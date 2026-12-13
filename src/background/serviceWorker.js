/**
 * Ghost Tab — Manifest V3 Background Service Worker
 * Registers all Chrome API listeners synchronously at top level, serializes
 * storage writes through an async queue, and never relies on persistent
 * in-memory state across worker suspensions.
 */

import { createBrowserStorage } from './storage.js';
import { createTabTracker } from './tabTracker.js';
import { createActivityEngine } from './activityEngine.js';

const storage = createBrowserStorage();
const tracker = createTabTracker(storage);
const engine = createActivityEngine(storage, tracker, chrome);

// Async mutex queue so concurrent Chrome events never interleave IndexedDB writes
let taskQueue = Promise.resolve();
let recomputeTimer = null;

function enqueue(fn) {
  const run = taskQueue.then(fn, fn);
  taskQueue = run.catch((err) => {
    console.error('[GhostTab SW]', err);
  });
  return run;
}

function scheduleRecompute(delayMs = 800) {
  if (recomputeTimer) clearTimeout(recomputeTimer);
  recomputeTimer = setTimeout(() => {
    enqueue(async () => {
      const settings = await storage.getSettings();
      if (!settings.paused) {
        await engine.recomputeSuggestions();
        await storage.bumpRevision();
      }
    });
  }, delayMs);
}

async function syncAllOpenTabs() {
  const liveTabs = await chrome.tabs.query({});
  await tracker.reconcileOpenTabs(liveTabs);
  const settings = await storage.getSettings();
  if (!settings.paused) {
    await engine.recomputeSuggestions();
  }
  await storage.bumpRevision();
}

// Configure side panel to open when clicking extension toolbar icon
if (chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}

chrome.runtime.onInstalled.addListener(() => {
  enqueue(async () => {
    await chrome.alarms.create('ghost_tab_maintenance', { periodInMinutes: 5 });
    await syncAllOpenTabs();
  });
});

chrome.runtime.onStartup.addListener(() => {
  enqueue(async () => {
    await chrome.alarms.create('ghost_tab_maintenance', { periodInMinutes: 5 });
    await syncAllOpenTabs();
  });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'ghost_tab_maintenance') {
    enqueue(async () => {
      await storage.pruneOldData();
      const settings = await storage.getSettings();
      if (!settings.paused) {
        await engine.recomputeSuggestions();
        await storage.bumpRevision();
      }
    });
  }
});

chrome.tabs.onCreated.addListener((tab) => {
  enqueue(async () => {
    const node = await tracker.handleTabCreated(tab);
    if (node) scheduleRecompute(1000);
  });
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  enqueue(async () => {
    try {
      const tab = await chrome.tabs.get(activeInfo.tabId);
      const node = await tracker.handleTabActivated(tab);
      if (node) {
        await storage.bumpRevision();
        scheduleRecompute(1200);
      }
    } catch {
      // Tab may have closed before tabs.get resolved
    }
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url && !changeInfo.title && changeInfo.status !== 'complete') return;
  enqueue(async () => {
    const node = await tracker.handleTabUpdated(tab, changeInfo);
    if (node) {
      await storage.bumpRevision();
      scheduleRecompute(1200);
    }
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  enqueue(async () => {
    const removed = await tracker.handleTabRemoved(tabId);
    if (removed) {
      await storage.bumpRevision();
      scheduleRecompute(1000);
    }
  });
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  enqueue(async () => {
    await tracker.handleWindowFocusChanged(windowId, async (wId) => {
      const tabs = await chrome.tabs.query({ active: true, windowId: wId });
      return tabs[0] || null;
    });
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  enqueue(async () => {
    switch (message.type) {
      case 'GET_DASHBOARD_STATE': {
        await syncAllOpenTabs();
        return engine.getDashboardState();
      }
      case 'RECOMPUTE_SUGGESTIONS': {
        await syncAllOpenTabs();
        return engine.getDashboardState();
      }
      case 'ACCEPT_SUGGESTION': {
        const act = await engine.acceptSuggestion(message.suggestionId, message.customName);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'REJECT_SUGGESTION': {
        await engine.rejectSuggestion(message.suggestionId);
        return { state: await engine.getDashboardState() };
      }
      case 'CREATE_ACTIVITY': {
        const act = await engine.createActivity(message.payload);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'UPDATE_ACTIVITY_MEMORY': {
        const act = await engine.updateActivityMemory(message.activityId, message.patch);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'ASSIGN_TAB': {
        const act = await engine.assignTabToActivity(message.tabNodeId, message.targetActivityId);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'REMOVE_TAB': {
        const act = await engine.removeTabFromActivity(message.tabNodeId, message.activityId);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'MERGE_ACTIVITIES': {
        const act = await engine.mergeActivities(message.sourceId, message.targetId);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'SEPARATE_ACTIVITY': {
        const act = await engine.separateActivity(
          message.activityId,
          message.tabNodeIds,
          message.newName
        );
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'PAUSE_ACTIVITY': {
        const act = await engine.pauseActivity(message.activityId);
        return { activity: act, state: await engine.getDashboardState() };
      }
      case 'RESUME_ACTIVITY': {
        const result = await engine.resumeActivity(message.activityId);
        return { ...result, state: await engine.getDashboardState() };
      }
      case 'DELETE_ACTIVITY': {
        await engine.deleteActivity(message.activityId);
        return { state: await engine.getDashboardState() };
      }
      case 'FOCUS_TAB': {
        return engine.focusTab(message.tab);
      }
      case 'SET_PAUSED': {
        await storage.updateSettings({ paused: Boolean(message.paused) });
        if (!message.paused) {
          await syncAllOpenTabs();
        }
        return { state: await engine.getDashboardState() };
      }
      case 'SET_THEME': {
        await storage.updateSettings({ theme: message.theme });
        return { state: await engine.getDashboardState() };
      }
      case 'ADD_EXCLUDED_DOMAIN': {
        const clean = String(message.domain || '')
          .trim()
          .toLowerCase()
          .replace(/^https?:\/\//, '')
          .replace(/\/.*$/, '')
          .replace(/^www\./, '');
        if (!clean) throw new Error('Invalid domain');
        const settings = await storage.getSettings();
        const nextDomains = Array.from(new Set([...settings.excludedDomains, clean]));
        await storage.updateSettings({ excludedDomains: nextDomains });
        await tracker.purgeExcludedDomain(clean);
        await engine.recomputeSuggestions();
        return { state: await engine.getDashboardState() };
      }
      case 'REMOVE_EXCLUDED_DOMAIN': {
        const settings = await storage.getSettings();
        const nextDomains = settings.excludedDomains.filter((d) => d !== message.domain);
        await storage.updateSettings({ excludedDomains: nextDomains });
        return { state: await engine.getDashboardState() };
      }
      case 'WIPE_ALL_DATA': {
        await storage.wipeAllData();
        return { state: await engine.getDashboardState() };
      }
      default:
        throw new Error(`Unknown message type: ${message.type}`);
    }
  })
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));

  return true; // Keep message channel open for async response
});
