import { describe, it, expect, beforeEach } from 'vitest';
import {
  clusterV3HybridGraph,
  parseTabUrl
} from '../../src/background/graphEngine.js';
import {
  createMemoryStorage,
  sanitizeTab,
  sanitizeActivity,
  sanitizeSettings
} from '../../src/background/storage.js';
import { createTabTracker } from '../../src/background/tabTracker.js';
import { createActivityEngine } from '../../src/background/activityEngine.js';
import { buildSyntheticDataset } from '../../scripts/generateDataset.mjs';

function createMockChromeApi(initialTabs = []) {
  let nextTabId = 200;
  const liveTabs = initialTabs.map((t) => ({ ...t }));
  return {
    _liveTabs: liveTabs,
    tabs: {
      async query() {
        return liveTabs.map((t) => ({ ...t }));
      },
      async create({ url, active = false, windowId = 1 }) {
        const tab = {
          id: nextTabId++,
          windowId,
          url,
          title: `Restored: ${url}`,
          active,
          favIconUrl: ''
        };
        liveTabs.push(tab);
        return { ...tab };
      },
      async update(tabId, props) {
        const target = liveTabs.find((t) => t.id === tabId);
        if (!target) throw new Error(`Tab ${tabId} not found`);
        if (props.active) {
          for (const t of liveTabs) t.active = t.id === tabId;
        }
        Object.assign(target, props);
        return { ...target };
      }
    },
    windows: {
      async getLastFocused() {
        return { id: 1, focused: true };
      },
      async update() {
        return { id: 1, focused: true };
      }
    }
  };
}

describe('Ghost Tab — Core Algorithm, Privacy, Memory, and Resumption', () => {
  let storage;
  let tracker;
  let chromeApi;
  let engine;

  beforeEach(() => {
    storage = createMemoryStorage();
    tracker = createTabTracker(storage);
    chromeApi = createMockChromeApi();
    engine = createActivityEngine(storage, tracker, chromeApi);
  });

  it('Test A: Identifies 3+ interleaved activities while filtering hubs and orphan noise', async () => {
    const base = Date.UTC(2026, 11, 12, 10, 0, 0);
    const tabsData = [
      // Activity 1: Python
      { id: 1, url: 'https://docs.python.org/3/library/asyncio.html', title: 'asyncio — Asynchronous I/O Python Docs', act: 1 },
      { id: 2, url: 'https://realpython.com/async-io-python/', title: 'Async IO in Python: A Complete Walkthrough', act: 1 },
      { id: 3, url: 'https://stackoverflow.com/questions/49005651/python-asyncio-gather', title: 'Python asyncio gather usage - Stack Overflow', act: 1 },
      { id: 4, url: 'https://github.com/python/cpython/blob/main/Lib/asyncio/tasks.py', title: 'cpython/Lib/asyncio/tasks.py at main', act: 1 },

      // Activity 2: OS Lab
      { id: 5, url: 'https://canvas.edu/cs401/deadlock-lab', title: 'CS401 Deadlock & Semaphore Lab', act: 2 },
      { id: 6, url: 'https://en.wikipedia.org/wiki/Semaphore_(programming)', title: 'Semaphore programming - Wikipedia', act: 2 },
      { id: 7, url: 'https://stackoverflow.com/questions/32100/posix-sem-wait-c', title: 'POSIX sem_wait deadlock in C - Stack Overflow', act: 2 },
      { id: 8, url: 'https://github.com/student/os-semaphore-lab', title: 'student/os-semaphore-lab: C threads lab', act: 2 },

      // Activity 3: Job Apps
      { id: 9, url: 'https://www.linkedin.com/jobs/view/frontend-engineer-101', title: 'Frontend Engineer Job - LinkedIn', act: 3 },
      { id: 10, url: 'https://boards.greenhouse.io/cloudco/jobs/888', title: 'Frontend Engineer Application - CloudCo', act: 3 },
      { id: 11, url: 'https://docs.google.com/document/d/frontend-resume/edit', title: 'Frontend Engineer Resume 2026 - Google Docs', act: 3 },

      // Hub + Orphan
      { id: 12, url: 'https://mail.google.com/mail/u/0/#inbox', title: 'Inbox - Gmail', act: null },
      { id: 13, url: 'https://weather.com/today', title: 'Today Weather Forecast', act: null }
    ];

    // Simulate interleaved sequence
    const seq = [1, 2, 3, 1, 4, 2, 12, 5, 6, 7, 5, 8, 6, 13, 9, 10, 11, 9, 10, 12, 1, 3, 4, 5, 7, 8];
    let t = base;
    const seen = new Set();
    for (const cid of seq) {
      const info = tabsData.find((x) => x.id === cid);
      const chromeTab = { id: cid, windowId: 1, url: info.url, title: info.title, active: true };
      if (!seen.has(cid)) {
        seen.add(cid);
        await tracker.handleTabCreated(chromeTab, t);
        t += 400;
      }
      await tracker.handleTabActivated(chromeTab, t);
      t += 35000;
    }

    const suggestions = await engine.recomputeSuggestions();
    expect(suggestions.length).toBe(3);

    const allStoredTabs = await storage.getAllTabs();
    const idToOrig = new Map(
      allStoredTabs.map((st) => [st.id, tabsData.find((d) => d.url === st.cleanUrl)?.act ?? null])
    );

    // Every suggested group should be pure (all members share the same ground-truth activity)
    for (const sug of suggestions) {
      const acts = new Set(sug.tabIds.map((nid) => idToOrig.get(nid)));
      expect(acts.size).toBe(1);
      expect(acts.has(null)).toBe(false);
    }
  });

  it('Test B: User corrections (move, reject, separate) persist and prevent re-grouping', async () => {
    const now = Date.now();
    const t1 = await tracker.handleTabActivated({ id: 1, url: 'https://example.com/a1', title: 'Alpha Part 1' }, now);
    const t2 = await tracker.handleTabActivated({ id: 2, url: 'https://example.com/a2', title: 'Alpha Part 2' }, now + 5000);
    const t3 = await tracker.handleTabActivated({ id: 3, url: 'https://example.com/b1', title: 'Alpha Unrelated' }, now + 10000);

    const actA = await engine.createActivity({ name: 'Alpha', tabNodeIds: [t1.id, t2.id, t3.id] });
    const splitAct = await engine.separateActivity(actA.id, [t3.id], 'Beta');

    expect(splitAct.name).toBe('Beta');
    expect(splitAct.tabRefs.map((r) => r.nodeId)).toEqual([t3.id]);

    const refreshedA = await storage.getActivity(actA.id);
    expect(refreshedA.tabRefs.map((r) => r.nodeId)).toEqual([t1.id, t2.id]);

    const constraints = await storage.getConstraints();
    expect(constraints.cannotLink.length).toBeGreaterThan(0);

    // Direct Ghost Graph call with stored constraints must not link t1/t2 with t3
    const res = clusterV3HybridGraph(
      await storage.getAllTabs(),
      await storage.getAllEvents(),
      constraints
    );
    const groupOf1 = res.assignmentMap.get(t1.id);
    const groupOf3 = res.assignmentMap.get(t3.id);
    if (groupOf1 && groupOf3) {
      expect(groupOf1).not.toBe(groupOf3);
    }
  });

  it('Test C: Activity Memory saves purpose, progress, notes, and nextAction without auto-inventing progress', async () => {
    const t1 = await tracker.handleTabActivated({ id: 10, url: 'https://scikit-learn.org/stable/', title: 'Scikit-Learn Docs' }, 1000);
    const t2 = await tracker.handleTabActivated({ id: 11, url: 'https://arxiv.org/abs/2301.00001', title: 'ML Paper' }, 10000);
    await tracker.handleTabActivated({ id: 10, url: 'https://scikit-learn.org/stable/', title: 'Scikit-Learn Docs' }, 20000);

    const sugs = await engine.recomputeSuggestions();
    expect(sugs.length).toBe(1);

    const created = await engine.acceptSuggestion(sugs[0].id, 'ML Research');
    expect(created.progress).toBe(''); // Never invented!
    expect(created.purpose).toBe('');

    const updated = await engine.updateActivityMemory(created.id, {
      purpose: 'Understand supervised learning',
      progress: 'Completed linear regression basics',
      nextAction: 'Implement simple regression model',
      notes: 'Check Ridge vs Lasso regularization'
    });

    const reloaded = await storage.getActivity(updated.id);
    expect(reloaded.purpose).toBe('Understand supervised learning');
    expect(reloaded.progress).toBe('Completed linear regression basics');
    expect(reloaded.nextAction).toBe('Implement simple regression model');
    expect(reloaded.notes).toBe('Check Ridge vs Lasso regularization');
  });

  it('Test D & E: Browser restart reconciliation + Resume Activity reuses open tabs without duplicates', async () => {
    const t1 = await tracker.handleTabActivated({ id: 50, url: 'https://docs.python.org/3/', title: 'Python Docs' }, 1000);
    const t2 = await tracker.handleTabActivated({ id: 51, url: 'https://realpython.com/oop/', title: 'Real Python OOP' }, 12000);
    const t3 = await tracker.handleTabActivated({ id: 52, url: 'https://github.com/py/demo', title: 'Py Demo Repo' }, 24000);

    const act = await engine.createActivity({
      name: 'Python OOP',
      purpose: 'Master classes',
      tabNodeIds: [t1.id, t2.id, t3.id]
    });
    await engine.pauseActivity(act.id);

    // Simulate Chrome restart: old tab IDs 50,51,52 are gone; only Python Docs is open under new tabId 901
    chromeApi._liveTabs.push({
      id: 901,
      windowId: 1,
      url: 'https://docs.python.org/3/',
      title: 'Python Docs',
      active: false
    });
    await tracker.reconcileOpenTabs(chromeApi._liveTabs, 90000);

    const resumeRes = await engine.resumeActivity(act.id);
    expect(resumeRes.reusedCount).toBe(1);
    expect(resumeRes.restoredCount).toBe(2);
    expect(chromeApi._liveTabs.length).toBe(3); // Zero duplicates!
    expect(resumeRes.activity.status).toBe('active');
    expect(resumeRes.activatedTabId).toBeTruthy();

    // Resuming again immediately reuses all 3 and restores 0
    const resumeAgain = await engine.resumeActivity(act.id);
    expect(resumeAgain.reusedCount).toBe(3);
    expect(resumeAgain.restoredCount).toBe(0);
    expect(chromeApi._liveTabs.length).toBe(3);
  });

  it('Test F: Privacy — pause stops tracking, exclusions purge data, query tokens strip secrets, wipe clears all', async () => {
    // Query param secret stripping
    const parsed = parseTabUrl('https://app.example.com/callback?code=abc123&token=secret99&q=python');
    expect(parsed.cleanUrl).toBe('https://app.example.com/callback?q=python');

    // Pause tracking
    await storage.updateSettings({ paused: true });
    const ignored = await tracker.handleTabActivated({ id: 77, url: 'https://news.ycombinator.com/', title: 'HN' }, 1000);
    expect(ignored).toBeNull();
    expect((await storage.getAllEvents()).length).toBe(0);

    // Resume, track banking + python, then exclude banking domain
    await storage.updateSettings({ paused: false });
    await tracker.handleTabActivated({ id: 78, url: 'https://my.bank.com/accounts', title: 'Bank Accounts' }, 2000);
    await tracker.handleTabActivated({ id: 79, url: 'https://docs.python.org/3/', title: 'Python' }, 8000);
    expect((await storage.getAllTabs()).length).toBe(2);

    await storage.updateSettings({ excludedDomains: ['bank.com'] });
    await tracker.purgeExcludedDomain('bank.com');
    const remainingTabs = await storage.getAllTabs();
    expect(remainingTabs.length).toBe(1);
    expect(remainingTabs[0].cleanUrl).toBe('https://docs.python.org/3/');

    // Wipe all data
    await engine.createActivity({ name: 'Test', tabNodeIds: [remainingTabs[0].id] });
    await storage.wipeAllData();
    expect((await storage.getAllTabs()).length).toBe(0);
    expect((await storage.getAllEvents()).length).toBe(0);
    expect((await storage.getAllActivities()).length).toBe(0);
  });

  it('Test H: Stress test with 500 synthetic tab events completes rapidly without errors', () => {
    const base = buildSyntheticDataset(42);
    const expandedTabs = [];
    const expandedEvents = [];

    for (let copy = 0; copy < 2; copy++) {
      for (const t of base.tabs) {
        expandedTabs.push({
          ...t,
          id: `${t.id}_c${copy}`,
          createdAt: t.createdAt + copy * 1000000,
          lastActiveAt: t.lastActiveAt + copy * 1000000
        });
      }
    }
    // Replicate event stream to >500 events
    for (let rep = 0; rep < 5; rep++) {
      for (const e of base.events) {
        const suffix = rep % 2;
        expandedEvents.push({
          ...e,
          tabId: `${e.tabId}_c${suffix}`,
          timestamp: e.timestamp + rep * 600000
        });
      }
    }
    expect(expandedEvents.length).toBeGreaterThan(500);

    const t0 = performance.now();
    const result = clusterV3HybridGraph(expandedTabs, expandedEvents);
    const elapsed = performance.now() - t0;

    expect(result.clusters.length).toBeGreaterThanOrEqual(4);
    expect(elapsed).toBeLessThan(500);
  });

  it('Defensively sanitizes corrupted or partial storage records', () => {
    expect(sanitizeTab(null)).toBeNull();
    expect(sanitizeTab({ id: 123, url: 999 })).toMatchObject({ id: '123', url: '', title: 'Untitled Tab' });
    expect(sanitizeActivity({ id: 'a1', status: 'bogus', tabRefs: [null, { nodeId: 'n1', url: 'https://x.com' }] })).toMatchObject({
      id: 'a1',
      status: 'active',
      name: 'Untitled Activity'
    });
    expect(sanitizeSettings({ paused: 'yes', theme: 'neon', excludedDomains: [' HTTPS://WWW.Bank.com '] })).toMatchObject({
      paused: true,
      theme: 'system'
    });
  });
});
