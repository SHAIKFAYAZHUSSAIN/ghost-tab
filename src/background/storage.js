/**
 * Ghost Tab — Local-First Persistence Layer
 * Uses IndexedDB (via `idb`) for structured activity/graph data and `chrome.storage.local`
 * for lightweight settings & reactive UI revision signals.
 * Never transmits data externally. Defensively validates records on read.
 */

import { openDB } from 'idb';

export const DB_NAME = 'ghost_tab_db';
export const DB_VERSION = 1;
export const MAX_EVENTS_RETAINED = 2500;
export const MAX_TABS_RETAINED = 400;

export const DEFAULT_SETTINGS = {
  paused: false,
  excludedDomains: [],
  theme: 'system',
  uiRevision: 0
};

let dbPromise = null;

export function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tabs')) {
          const tabStore = db.createObjectStore('tabs', { keyPath: 'id' });
          tabStore.createIndex('chromeTabId', 'chromeTabId', { unique: false });
          tabStore.createIndex('cleanUrl', 'cleanUrl', { unique: false });
          tabStore.createIndex('lastActiveAt', 'lastActiveAt', { unique: false });
        }
        if (!db.objectStoreNames.contains('events')) {
          const evStore = db.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
          evStore.createIndex('timestamp', 'timestamp', { unique: false });
          evStore.createIndex('tabId', 'tabId', { unique: false });
        }
        if (!db.objectStoreNames.contains('activities')) {
          const actStore = db.createObjectStore('activities', { keyPath: 'id' });
          actStore.createIndex('status', 'status', { unique: false });
          actStore.createIndex('lastActiveAt', 'lastActiveAt', { unique: false });
        }
        if (!db.objectStoreNames.contains('suggestions')) {
          db.createObjectStore('suggestions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('constraints')) {
          db.createObjectStore('constraints', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      }
    });
  }
  return dbPromise;
}

export function sanitizeTab(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  return {
    id: String(raw.id),
    chromeTabId: typeof raw.chromeTabId === 'number' ? raw.chromeTabId : null,
    windowId: typeof raw.windowId === 'number' ? raw.windowId : null,
    url: typeof raw.url === 'string' ? raw.url : '',
    cleanUrl: typeof raw.cleanUrl === 'string' ? raw.cleanUrl : '',
    title: typeof raw.title === 'string' ? raw.title : 'Untitled Tab',
    favIconUrl: typeof raw.favIconUrl === 'string' ? raw.favIconUrl : '',
    openerTabId: typeof raw.openerTabId === 'string' ? raw.openerTabId : null,
    isOpen: Boolean(raw.isOpen),
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    lastActiveAt: Number.isFinite(raw.lastActiveAt) ? raw.lastActiveAt : Date.now()
  };
}

export function sanitizeActivity(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const tabRefs = Array.isArray(raw.tabRefs)
    ? raw.tabRefs
        .filter((r) => r && typeof r === 'object' && (r.nodeId || r.url))
        .map((r) => ({
          nodeId: String(r.nodeId || ''),
          url: String(r.url || ''),
          cleanUrl: String(r.cleanUrl || r.url || ''),
          title: String(r.title || 'Untitled Tab'),
          favIconUrl: typeof r.favIconUrl === 'string' ? r.favIconUrl : '',
          lastChromeTabId: typeof r.lastChromeTabId === 'number' ? r.lastChromeTabId : null,
          lastActiveAt: Number.isFinite(r.lastActiveAt) ? r.lastActiveAt : Date.now()
        }))
    : [];

  return {
    id: String(raw.id),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Untitled Activity',
    purpose: typeof raw.purpose === 'string' ? raw.purpose : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    progress: typeof raw.progress === 'string' ? raw.progress : '',
    nextAction: typeof raw.nextAction === 'string' ? raw.nextAction : '',
    status: raw.status === 'paused' ? 'paused' : 'active',
    tabRefs,
    lastFocusedUrl: typeof raw.lastFocusedUrl === 'string' ? raw.lastFocusedUrl : '',
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
    lastActiveAt: Number.isFinite(raw.lastActiveAt) ? raw.lastActiveAt : Date.now()
  };
}

export function sanitizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    paused: Boolean(src.paused),
    excludedDomains: Array.isArray(src.excludedDomains)
      ? Array.from(
          new Set(
            src.excludedDomains
              .filter((d) => typeof d === 'string' && d.trim())
              .map((d) => d.trim().toLowerCase().replace(/^www\./, ''))
          )
        )
      : [],
    theme: ['light', 'dark', 'system'].includes(src.theme) ? src.theme : 'system',
    uiRevision: Number.isFinite(src.uiRevision) ? src.uiRevision : 0
  };
}

/**
 * Creates a storage service backed by IndexedDB + chrome.storage.local.
 */
export function createBrowserStorage() {
  async function getSettings() {
    const data = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
    return sanitizeSettings({ ...DEFAULT_SETTINGS, ...data });
  }

  async function updateSettings(patch) {
    const current = await getSettings();
    const next = sanitizeSettings({ ...current, ...patch, uiRevision: current.uiRevision + 1 });
    await chrome.storage.local.set(next);
    return next;
  }

  async function bumpRevision() {
    const current = await getSettings();
    const nextRev = current.uiRevision + 1;
    await chrome.storage.local.set({ uiRevision: nextRev });
    return nextRev;
  }

  async function getAllTabs() {
    const db = await getDb();
    const rows = await db.getAll('tabs');
    return rows.map(sanitizeTab).filter(Boolean);
  }

  async function getTab(id) {
    const db = await getDb();
    return sanitizeTab(await db.get('tabs', id));
  }

  async function putTab(tab) {
    const clean = sanitizeTab(tab);
    if (!clean) return null;
    const db = await getDb();
    await db.put('tabs', clean);
    return clean;
  }

  async function deleteTab(id) {
    const db = await getDb();
    await db.delete('tabs', id);
  }

  async function addEvent(ev) {
    const db = await getDb();
    const record = {
      type: ev.type,
      tabId: String(ev.tabId),
      timestamp: Number.isFinite(ev.timestamp) ? ev.timestamp : Date.now(),
      dwellMs: Number.isFinite(ev.dwellMs) ? ev.dwellMs : null,
      openerTabId: ev.openerTabId ? String(ev.openerTabId) : null
    };
    const key = await db.add('events', record);
    return { ...record, id: key };
  }

  async function updateEventDwell(eventId, dwellMs) {
    if (!eventId) return;
    const db = await getDb();
    const ev = await db.get('events', eventId);
    if (ev) {
      ev.dwellMs = Math.max(0, Math.round(dwellMs));
      await db.put('events', ev);
    }
  }

  async function getAllEvents() {
    const db = await getDb();
    const rows = await db.getAll('events');
    return rows.filter((e) => e && e.tabId && Number.isFinite(e.timestamp));
  }

  async function pruneOldData() {
    const db = await getDb();
    const allEvents = await getAllEvents();
    if (allEvents.length > MAX_EVENTS_RETAINED) {
      allEvents.sort((a, b) => a.timestamp - b.timestamp);
      const toDelete = allEvents.slice(0, allEvents.length - MAX_EVENTS_RETAINED);
      const tx = db.transaction('events', 'readwrite');
      for (const ev of toDelete) {
        await tx.store.delete(ev.id);
      }
      await tx.done;
    }

    const allTabs = await getAllTabs();
    const closedTabs = allTabs
      .filter((t) => !t.isOpen)
      .sort((a, b) => a.lastActiveAt - b.lastActiveAt);
    if (allTabs.length > MAX_TABS_RETAINED && closedTabs.length > 0) {
      const activities = await getAllActivities();
      const protectedIds = new Set(
        activities.flatMap((a) => a.tabRefs.map((r) => r.nodeId))
      );
      const excess = allTabs.length - MAX_TABS_RETAINED;
      let removed = 0;
      const tx = db.transaction('tabs', 'readwrite');
      for (const t of closedTabs) {
        if (removed >= excess) break;
        if (!protectedIds.has(t.id)) {
          await tx.store.delete(t.id);
          removed += 1;
        }
      }
      await tx.done;
    }
  }

  async function getAllActivities() {
    const db = await getDb();
    const rows = await db.getAll('activities');
    return rows.map(sanitizeActivity).filter(Boolean);
  }

  async function getActivity(id) {
    const db = await getDb();
    return sanitizeActivity(await db.get('activities', id));
  }

  async function putActivity(activity) {
    const clean = sanitizeActivity(activity);
    if (!clean) return null;
    const db = await getDb();
    await db.put('activities', clean);
    return clean;
  }

  async function deleteActivity(id) {
    const db = await getDb();
    await db.delete('activities', id);
  }

  async function getSuggestions() {
    const db = await getDb();
    const rows = await db.getAll('suggestions');
    return rows.filter((s) => s && s.id && Array.isArray(s.tabIds));
  }

  async function replaceSuggestions(nextSuggestions) {
    const db = await getDb();
    const tx = db.transaction('suggestions', 'readwrite');
    await tx.store.clear();
    for (const s of nextSuggestions) {
      await tx.store.put(s);
    }
    await tx.done;
  }

  async function getConstraints() {
    const db = await getDb();
    const row = await db.get('constraints', 'user_feedback');
    return {
      id: 'user_feedback',
      cannotLink: Array.isArray(row?.cannotLink) ? row.cannotLink : [],
      mustLink: Array.isArray(row?.mustLink) ? row.mustLink : [],
      dismissedSignatures: Array.isArray(row?.dismissedSignatures) ? row.dismissedSignatures : []
    };
  }

  async function saveConstraints(next) {
    const db = await getDb();
    await db.put('constraints', {
      id: 'user_feedback',
      cannotLink: Array.from(new Set(next.cannotLink || [])).slice(-500),
      mustLink: Array.from(new Set(next.mustLink || [])).slice(-500),
      dismissedSignatures: Array.from(new Set(next.dismissedSignatures || [])).slice(-200)
    });
  }

  async function getMeta(key) {
    const db = await getDb();
    const row = await db.get('meta', key);
    return row ? row.value : null;
  }

  async function setMeta(key, value) {
    const db = await getDb();
    await db.put('meta', { key, value });
  }

  async function deleteEventsForTabIds(tabIdSet) {
    if (!tabIdSet || tabIdSet.size === 0) return;
    const db = await getDb();
    const events = await getAllEvents();
    const tx = db.transaction('events', 'readwrite');
    for (const ev of events) {
      if (tabIdSet.has(ev.tabId)) {
        await tx.store.delete(ev.id);
      }
    }
    await tx.done;
  }

  async function wipeAllData() {
    const db = await getDb();
    const stores = ['tabs', 'events', 'activities', 'suggestions', 'constraints', 'meta'];
    const tx = db.transaction(stores, 'readwrite');
    for (const name of stores) {
      await tx.objectStore(name).clear();
    }
    await tx.done;

    const current = await getSettings();
    const reset = {
      ...DEFAULT_SETTINGS,
      theme: current.theme,
      uiRevision: current.uiRevision + 1
    };
    await chrome.storage.local.set(reset);
    return reset;
  }

  return {
    getSettings,
    updateSettings,
    bumpRevision,
    getAllTabs,
    getTab,
    putTab,
    deleteTab,
    addEvent,
    updateEventDwell,
    getAllEvents,
    pruneOldData,
    getAllActivities,
    getActivity,
    putActivity,
    deleteActivity,
    getSuggestions,
    replaceSuggestions,
    getConstraints,
    saveConstraints,
    getMeta,
    setMeta,
    deleteEventsForTabIds,
    wipeAllData
  };
}

/**
 * In-memory storage adapter for Vitest unit/integration tests (mirrors createBrowserStorage API).
 */
export function createMemoryStorage() {
  let settings = { ...DEFAULT_SETTINGS };
  const tabs = new Map();
  let eventSeq = 1;
  const events = new Map();
  const activities = new Map();
  const suggestions = new Map();
  let constraints = { id: 'user_feedback', cannotLink: [], mustLink: [], dismissedSignatures: [] };
  const meta = new Map();

  return {
    async getSettings() {
      return { ...settings, excludedDomains: [...settings.excludedDomains] };
    },
    async updateSettings(patch) {
      settings = sanitizeSettings({ ...settings, ...patch, uiRevision: settings.uiRevision + 1 });
      return { ...settings };
    },
    async bumpRevision() {
      settings.uiRevision += 1;
      return settings.uiRevision;
    },
    async getAllTabs() {
      return Array.from(tabs.values()).map(sanitizeTab).filter(Boolean);
    },
    async getTab(id) {
      return sanitizeTab(tabs.get(id));
    },
    async putTab(tab) {
      const clean = sanitizeTab(tab);
      if (!clean) return null;
      tabs.set(clean.id, clean);
      return clean;
    },
    async deleteTab(id) {
      tabs.delete(id);
    },
    async addEvent(ev) {
      const rec = {
        id: eventSeq++,
        type: ev.type,
        tabId: String(ev.tabId),
        timestamp: ev.timestamp ?? Date.now(),
        dwellMs: ev.dwellMs ?? null,
        openerTabId: ev.openerTabId ?? null
      };
      events.set(rec.id, rec);
      return rec;
    },
    async updateEventDwell(eventId, dwellMs) {
      const ev = events.get(eventId);
      if (ev) ev.dwellMs = Math.max(0, Math.round(dwellMs));
    },
    async getAllEvents() {
      return Array.from(events.values());
    },
    async pruneOldData() {},
    async getAllActivities() {
      return Array.from(activities.values()).map(sanitizeActivity).filter(Boolean);
    },
    async getActivity(id) {
      return sanitizeActivity(activities.get(id));
    },
    async putActivity(act) {
      const clean = sanitizeActivity(act);
      if (!clean) return null;
      activities.set(clean.id, clean);
      return clean;
    },
    async deleteActivity(id) {
      activities.delete(id);
    },
    async getSuggestions() {
      return Array.from(suggestions.values());
    },
    async replaceSuggestions(next) {
      suggestions.clear();
      for (const s of next) suggestions.set(s.id, s);
    },
    async getConstraints() {
      return { ...constraints };
    },
    async saveConstraints(next) {
      constraints = {
        id: 'user_feedback',
        cannotLink: Array.from(new Set(next.cannotLink || [])),
        mustLink: Array.from(new Set(next.mustLink || [])),
        dismissedSignatures: Array.from(new Set(next.dismissedSignatures || []))
      };
    },
    async getMeta(key) {
      return meta.get(key) ?? null;
    },
    async setMeta(key, value) {
      meta.set(key, value);
    },
    async deleteEventsForTabIds(tabIdSet) {
      for (const [id, ev] of events.entries()) {
        if (tabIdSet.has(ev.tabId)) events.delete(id);
      }
    },
    async wipeAllData() {
      tabs.clear();
      events.clear();
      activities.clear();
      suggestions.clear();
      constraints = { id: 'user_feedback', cannotLink: [], mustLink: [], dismissedSignatures: [] };
      meta.clear();
      settings = { ...DEFAULT_SETTINGS, theme: settings.theme, uiRevision: settings.uiRevision + 1 };
      return { ...settings };
    }
  };
}
