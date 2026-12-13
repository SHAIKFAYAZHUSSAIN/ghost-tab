/**
 * Ghost Tab — Tab Event Tracker
 * Observes Chrome tab lifecycle events while enforcing privacy rules (pause, exclusions,
 * internal URL filtering) and persisting dwell/focus state across MV3 SW restarts.
 */

import { parseTabUrl } from './graphEngine.js';

export function isDomainExcluded(domain, excludedDomains = []) {
  if (!domain || !excludedDomains.length) return false;
  const normalized = domain.toLowerCase().replace(/^www\./, '');
  return excludedDomains.some((ex) => {
    const clean = ex.toLowerCase().replace(/^www\./, '');
    return normalized === clean || normalized.endsWith(`.${clean}`);
  });
}

function makeNodeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `node_${crypto.randomUUID()}`;
  }
  return `node_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createTabTracker(storage) {
  /**
   * Determines whether a Chrome tab should be ignored by Ghost Tab.
   */
  async function shouldIgnoreTab(chromeTab, settingsOverride = null) {
    const settings = settingsOverride || (await storage.getSettings());
    if (settings.paused) return { ignore: true, reason: 'paused' };
    if (!chromeTab || !chromeTab.url) return { ignore: true, reason: 'no_url' };
    const parsed = parseTabUrl(chromeTab.url);
    if (parsed.isInternal) return { ignore: true, reason: 'internal' };
    if (isDomainExcluded(parsed.domain, settings.excludedDomains)) {
      return { ignore: true, reason: 'excluded', parsed };
    }
    return { ignore: false, parsed, settings };
  }

  /**
   * Resolves an existing logical nodeId for a live Chrome tab, or creates one.
   */
  async function upsertNodeForChromeTab(chromeTab, { timestamp = Date.now(), markOpen = true } = {}) {
    const parsed = parseTabUrl(chromeTab.url);
    const allTabs = await storage.getAllTabs();

    // 1. Match by active chromeTabId first
    let existing = allTabs.find((t) => t.chromeTabId === chromeTab.id);

    // 2. After browser restart, chromeTabId changes; match by cleanUrl (prefer closed/unmatched node)
    if (!existing) {
      const candidates = allTabs
        .filter((t) => t.cleanUrl === parsed.cleanUrl)
        .sort((a, b) => (a.isOpen === b.isOpen ? b.lastActiveAt - a.lastActiveAt : a.isOpen ? 1 : -1));
      if (candidates.length > 0 && !candidates[0].isOpen) {
        existing = candidates[0];
      }
    }

    let openerNodeId = existing?.openerTabId ?? null;
    if (!openerNodeId && typeof chromeTab.openerTabId === 'number') {
      const openerNode = allTabs.find((t) => t.chromeTabId === chromeTab.openerTabId);
      if (openerNode) openerNodeId = openerNode.id;
    }

    const node = await storage.putTab({
      id: existing ? existing.id : makeNodeId(),
      chromeTabId: chromeTab.id,
      windowId: chromeTab.windowId ?? null,
      url: parsed.cleanUrl,
      cleanUrl: parsed.cleanUrl,
      title: chromeTab.title || existing?.title || parsed.domain || 'Untitled Tab',
      favIconUrl: chromeTab.favIconUrl || existing?.favIconUrl || '',
      openerTabId: openerNodeId,
      isOpen: markOpen,
      createdAt: existing ? existing.createdAt : timestamp,
      lastActiveAt: timestamp
    });

    // Keep any Activity tabRefs metadata synced if this URL/node belongs to an activity
    await syncActivityTabRef(node);

    return node;
  }

  async function syncActivityTabRef(node) {
    if (!node) return;
    const activities = await storage.getAllActivities();
    for (const act of activities) {
      let changed = false;
      const nextRefs = act.tabRefs.map((ref) => {
        if (ref.nodeId === node.id || (ref.cleanUrl && ref.cleanUrl === node.cleanUrl)) {
          changed = true;
          return {
            ...ref,
            nodeId: node.id,
            url: node.url,
            cleanUrl: node.cleanUrl,
            title: node.title || ref.title,
            favIconUrl: node.favIconUrl || ref.favIconUrl,
            lastChromeTabId: node.chromeTabId,
            lastActiveAt: node.lastActiveAt
          };
        }
        return ref;
      });
      if (changed) {
        await storage.putActivity({ ...act, tabRefs: nextRefs });
      }
    }
  }

  /**
   * Finalizes dwell time on the previously focused tab (persisted in IndexedDB meta store
   * so MV3 service worker sleep/wakeup preserves accurate dwell measurement).
   */
  async function finalizePreviousDwell(now = Date.now()) {
    const activeState = await storage.getMeta('activeFocusState');
    if (activeState && activeState.eventId && activeState.startedAt) {
      const dwellMs = Math.max(0, Math.min(now - activeState.startedAt, 60 * 60 * 1000));
      await storage.updateEventDwell(activeState.eventId, dwellMs);
    }
    return activeState;
  }

  async function handleTabCreated(chromeTab, timestamp = Date.now()) {
    const check = await shouldIgnoreTab(chromeTab);
    if (check.ignore) return null;
    const node = await upsertNodeForChromeTab(chromeTab, { timestamp, markOpen: true });
    await storage.addEvent({
      type: 'created',
      tabId: node.id,
      timestamp,
      openerTabId: node.openerTabId,
      dwellMs: chromeTab.active ? null : 0
    });
    return node;
  }

  async function handleTabActivated(chromeTab, timestamp = Date.now()) {
    await finalizePreviousDwell(timestamp);
    const check = await shouldIgnoreTab(chromeTab);
    if (check.ignore) {
      await storage.setMeta('activeFocusState', null);
      return null;
    }

    const node = await upsertNodeForChromeTab(chromeTab, { timestamp, markOpen: true });
    const ev = await storage.addEvent({
      type: 'activated',
      tabId: node.id,
      timestamp,
      dwellMs: 15000 // Updated accurately when next activation/blur occurs
    });

    await storage.setMeta('activeFocusState', {
      nodeId: node.id,
      chromeTabId: chromeTab.id,
      eventId: ev.id,
      startedAt: timestamp
    });

    // Update lastActiveAt and lastFocusedUrl on any owning active activity
    const activities = await storage.getAllActivities();
    for (const act of activities) {
      if (act.status === 'active' && act.tabRefs.some((r) => r.nodeId === node.id || r.cleanUrl === node.cleanUrl)) {
        await storage.putActivity({
          ...act,
          lastFocusedUrl: node.cleanUrl,
          lastActiveAt: timestamp,
          updatedAt: timestamp
        });
      }
    }

    return node;
  }

  async function handleTabUpdated(chromeTab, changeInfo = {}, timestamp = Date.now()) {
    if (!changeInfo.url && !changeInfo.title && changeInfo.status !== 'complete') {
      return null;
    }
    const check = await shouldIgnoreTab(chromeTab);
    if (check.ignore) {
      // If user navigated an open tab into an excluded domain, detach live chromeTabId
      if (check.reason === 'excluded') {
        const allTabs = await storage.getAllTabs();
        const old = allTabs.find((t) => t.chromeTabId === chromeTab.id);
        if (old) {
          await storage.putTab({ ...old, isOpen: false, chromeTabId: null });
        }
      }
      return null;
    }

    const node = await upsertNodeForChromeTab(chromeTab, { timestamp, markOpen: true });
    if (changeInfo.url) {
      await storage.addEvent({
        type: 'updated',
        tabId: node.id,
        timestamp,
        dwellMs: null
      });
    }
    return node;
  }

  async function handleTabRemoved(chromeTabId, timestamp = Date.now()) {
    const activeState = await storage.getMeta('activeFocusState');
    if (activeState && activeState.chromeTabId === chromeTabId) {
      await finalizePreviousDwell(timestamp);
      await storage.setMeta('activeFocusState', null);
    }

    const allTabs = await storage.getAllTabs();
    const existing = allTabs.find((t) => t.chromeTabId === chromeTabId);
    if (!existing) return null;

    await storage.putTab({
      ...existing,
      isOpen: false,
      chromeTabId: null,
      lastActiveAt: timestamp
    });

    const settings = await storage.getSettings();
    if (!settings.paused) {
      await storage.addEvent({
        type: 'closed',
        tabId: existing.id,
        timestamp,
        dwellMs: 0
      });
    }
    return existing;
  }

  async function handleWindowFocusChanged(windowId, getActiveTabInWindow, timestamp = Date.now()) {
    if (windowId === -1) {
      await finalizePreviousDwell(timestamp);
      await storage.setMeta('activeFocusState', null);
      return null;
    }
    if (!getActiveTabInWindow) return null;
    const activeTab = await getActiveTabInWindow(windowId);
    if (activeTab) {
      return handleTabActivated(activeTab, timestamp);
    }
    return null;
  }

  /**
   * Reconciles live Chrome tabs with stored nodes & activities on startup, extension
   * reload, or manual sync. Crucial for browser restarts where tab IDs reset.
   */
  async function reconcileOpenTabs(liveChromeTabs = [], timestamp = Date.now()) {
    const settings = await storage.getSettings();
    const allTabs = await storage.getAllTabs();
    const liveIds = new Set(liveChromeTabs.map((t) => t.id));

    // Mark previously open tabs that no longer exist as closed
    for (const stored of allTabs) {
      if (stored.isOpen && (stored.chromeTabId === null || !liveIds.has(stored.chromeTabId))) {
        await storage.putTab({ ...stored, isOpen: false, chromeTabId: null });
      }
    }

    if (settings.paused) {
      return;
    }

    for (const cTab of liveChromeTabs) {
      const check = await shouldIgnoreTab(cTab, settings);
      if (check.ignore) continue;
      await upsertNodeForChromeTab(cTab, { timestamp, markOpen: true });
    }
  }

  /**
   * Purges all stored tabs/events/suggestions/activity refs matching an excluded domain.
   */
  async function purgeExcludedDomain(domain) {
    const allTabs = await storage.getAllTabs();
    const toRemove = new Set();
    for (const t of allTabs) {
      const { domain: d } = parseTabUrl(t.url);
      if (isDomainExcluded(d, [domain])) {
        toRemove.add(t.id);
        await storage.deleteTab(t.id);
      }
    }
    await storage.deleteEventsForTabIds(toRemove);

    // Strip excluded tab refs from suggestions
    const suggestions = await storage.getSuggestions();
    const filteredSuggestions = suggestions
      .map((s) => ({ ...s, tabIds: s.tabIds.filter((id) => !toRemove.has(id)) }))
      .filter((s) => s.tabIds.length >= 2);
    await storage.replaceSuggestions(filteredSuggestions);
  }

  return {
    shouldIgnoreTab,
    upsertNodeForChromeTab,
    handleTabCreated,
    handleTabActivated,
    handleTabUpdated,
    handleTabRemoved,
    handleWindowFocusChanged,
    reconcileOpenTabs,
    purgeExcludedDomain
  };
}
