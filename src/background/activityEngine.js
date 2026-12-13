/**
 * Ghost Tab — Activity & Resumption Engine
 * Bridges the pure Ghost Graph clustering engine with user-owned Activity Memory,
 * mixed-initiative suggestions, user corrections, and deduplicated tab resumption.
 */

import {
  clusterV3HybridGraph,
  computeBehaviourScore,
  computeTemporalScore,
  computeSemanticScore,
  extractBehaviourSignals,
  buildSemanticIndex,
  parseTabUrl,
  pairKey
} from './graphEngine.js';

function makeId(prefix = 'act') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function signatureForTabIds(tabIds, tabMap) {
  return tabIds
    .map((id) => tabMap.get(id)?.cleanUrl || id)
    .sort()
    .join('|');
}

export function createActivityEngine(storage, tracker, chromeApi = null) {
  /**
   * Recomputes Ghost Graph V3 suggestions over tabs not already claimed by
   * confirmed active/paused activities. Never overwrites confirmed activities.
   */
  async function recomputeSuggestions() {
    const allTabs = await storage.getAllTabs();
    const events = await storage.getAllEvents();
    const activities = await storage.getAllActivities();
    const constraints = await storage.getConstraints();
    const oldSuggestions = await storage.getSuggestions();

    const claimedNodeIds = new Set();
    const claimedUrls = new Set();
    for (const act of activities) {
      for (const ref of act.tabRefs) {
        if (ref.nodeId) claimedNodeIds.add(ref.nodeId);
        if (ref.cleanUrl) claimedUrls.add(ref.cleanUrl);
      }
    }

    // Consider open tabs + recently active closed tabs (last 7 days) not yet claimed
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const candidateTabs = allTabs.filter(
      (t) =>
        !claimedNodeIds.has(t.id) &&
        !claimedUrls.has(t.cleanUrl) &&
        (t.isOpen || t.lastActiveAt >= cutoff)
    );

    if (candidateTabs.length < 2) {
      await storage.replaceSuggestions([]);
      return [];
    }

    // Build previous assignments map for hysteresis stability
    const previousAssignments = new Map();
    for (const sug of oldSuggestions) {
      for (const tid of sug.tabIds) {
        previousAssignments.set(tid, sug.id);
      }
    }

    const result = clusterV3HybridGraph(
      candidateTabs,
      events,
      {
        cannotLink: constraints.cannotLink,
        mustLink: constraints.mustLink,
        previousAssignments
      },
      { wB: 0.50, wT: 0.20, wM: 0.30 }
    );

    const tabMap = new Map(candidateTabs.map((t) => [t.id, t]));
    const dismissedSet = new Set(constraints.dismissedSignatures || []);

    const nextSuggestions = [];
    for (const cl of result.clusters) {
      // Only suggest clusters that include at least 1 currently open tab or >= 2 recent tabs
      const openCount = cl.tabIds.filter((id) => tabMap.get(id)?.isOpen).length;
      if (openCount === 0 && cl.tabIds.length < 2) continue;

      const sig = signatureForTabIds(cl.tabIds, tabMap);
      if (dismissedSet.has(sig)) continue;

      // Preserve existing suggestion ID if member overlap >= 60%
      const matchingOld = oldSuggestions.find((old) => {
        const overlap = old.tabIds.filter((id) => cl.tabIds.includes(id)).length;
        return overlap / Math.max(cl.tabIds.length, old.tabIds.length) >= 0.6;
      });

      nextSuggestions.push({
        id: matchingOld ? matchingOld.id : makeId('sug'),
        suggestedName: cl.suggestedName,
        tabIds: cl.tabIds,
        confidence: cl.confidence,
        uncertainty: cl.uncertainty,
        signature: sig,
        status: 'pending',
        createdAt: matchingOld ? matchingOld.createdAt : Date.now()
      });
    }

    await storage.replaceSuggestions(nextSuggestions);
    return nextSuggestions;
  }

  /**
   * Computes lightweight affinity hints from unassigned open tabs to existing active activities.
   */
  async function computeUnassignedHints(unassignedTabs, activeActivities, allTabs, events) {
    if (!unassignedTabs.length || !activeActivities.length) return {};
    const signals = extractBehaviourSignals(allTabs, events);
    const semantic = buildSemanticIndex(allTabs);
    const constraints = await storage.getConstraints();
    const cannotSet = new Set(constraints.cannotLink || []);
    const hints = {};

    for (const uTab of unassignedTabs) {
      let bestAct = null;
      let bestScore = 0;

      for (const act of activeActivities) {
        let maxSim = 0;
        let blocked = false;
        for (const ref of act.tabRefs) {
          if (!ref.nodeId) continue;
          const pk = pairKey(uTab.id, ref.nodeId);
          const urlPk = pairKey(uTab.cleanUrl, ref.cleanUrl || ref.url);
          if (cannotSet.has(pk) || cannotSet.has(urlPk)) {
            blocked = true;
            break;
          }
          const B = computeBehaviourScore(uTab.id, ref.nodeId, signals);
          const T = computeTemporalScore(uTab.id, ref.nodeId, signals);
          const M = computeSemanticScore(uTab.id, ref.nodeId, semantic);
          const s = 0.50 * B + 0.20 * T + 0.30 * M;
          if (s > maxSim) maxSim = s;
        }
        if (!blocked && maxSim >= 0.38 && maxSim > bestScore) {
          bestScore = maxSim;
          bestAct = act;
        }
      }

      if (bestAct) {
        hints[uTab.id] = {
          activityId: bestAct.id,
          activityName: bestAct.name,
          confidence: Number(bestScore.toFixed(2))
        };
      }
    }

    return hints;
  }

  async function acceptSuggestion(suggestionId, customName = null) {
    const suggestions = await storage.getSuggestions();
    const sug = suggestions.find((s) => s.id === suggestionId);
    if (!sug) throw new Error('Suggestion not found');

    const allTabs = await storage.getAllTabs();
    const tabMap = new Map(allTabs.map((t) => [t.id, t]));
    const selectedTabs = sug.tabIds.map((id) => tabMap.get(id)).filter(Boolean);
    if (!selectedTabs.length) throw new Error('No tabs available in suggestion');

    const now = Date.now();
    const tabRefs = selectedTabs.map((t) => ({
      nodeId: t.id,
      url: t.url,
      cleanUrl: t.cleanUrl,
      title: t.title,
      favIconUrl: t.favIconUrl,
      lastChromeTabId: t.chromeTabId,
      lastActiveAt: t.lastActiveAt
    }));

    // Do NOT invent fake progress; keep purpose/progress/nextAction empty for user confirmation
    const activity = await storage.putActivity({
      id: makeId('act'),
      name: customName && customName.trim() ? customName.trim() : sug.suggestedName,
      purpose: '',
      notes: '',
      progress: '',
      nextAction: '',
      status: 'active',
      tabRefs,
      lastFocusedUrl: selectedTabs[selectedTabs.length - 1]?.cleanUrl || '',
      createdAt: now,
      updatedAt: now,
      lastActiveAt: Math.max(...selectedTabs.map((t) => t.lastActiveAt || now))
    });

    // Record positive mustLink affinities among accepted tabs
    const constraints = await storage.getConstraints();
    const nextMust = [...constraints.mustLink];
    for (let i = 0; i < selectedTabs.length; i++) {
      for (let j = i + 1; j < selectedTabs.length; j++) {
        nextMust.push(pairKey(selectedTabs[i].id, selectedTabs[j].id));
      }
    }
    await storage.saveConstraints({ ...constraints, mustLink: nextMust });
    await storage.replaceSuggestions(suggestions.filter((s) => s.id !== suggestionId));
    await recomputeSuggestions();
    await storage.bumpRevision();
    return activity;
  }

  async function rejectSuggestion(suggestionId) {
    const suggestions = await storage.getSuggestions();
    const sug = suggestions.find((s) => s.id === suggestionId);
    if (!sug) return false;

    const allTabs = await storage.getAllTabs();
    const tabMap = new Map(allTabs.map((t) => [t.id, t]));
    const constraints = await storage.getConstraints();

    const nextCannot = [...constraints.cannotLink];
    // Penalize cross-pairs from rejected cluster so it isn't immediately regenerated identically
    for (let i = 0; i < sug.tabIds.length; i++) {
      for (let j = i + 1; j < sug.tabIds.length; j++) {
        const a = sug.tabIds[i];
        const b = sug.tabIds[j];
        nextCannot.push(pairKey(a, b));
        const ta = tabMap.get(a);
        const tb = tabMap.get(b);
        if (ta?.cleanUrl && tb?.cleanUrl) {
          nextCannot.push(pairKey(ta.cleanUrl, tb.cleanUrl));
        }
      }
    }
    const nextDismissed = [...(constraints.dismissedSignatures || [])];
    if (sug.signature) nextDismissed.push(sug.signature);

    await storage.saveConstraints({
      ...constraints,
      cannotLink: nextCannot,
      dismissedSignatures: nextDismissed
    });

    await storage.replaceSuggestions(suggestions.filter((s) => s.id !== suggestionId));
    await storage.bumpRevision();
    return true;
  }

  async function createActivity({ name, purpose = '', notes = '', progress = '', nextAction = '', tabNodeIds = [] }) {
    const allTabs = await storage.getAllTabs();
    const tabMap = new Map(allTabs.map((t) => [t.id, t]));
    const chosen = tabNodeIds.map((id) => tabMap.get(id)).filter(Boolean);
    const now = Date.now();

    // Ensure chosen tabs are detached from any existing activities to keep ownership clean
    if (chosen.length) {
      const chosenIds = new Set(chosen.map((t) => t.id));
      const existing = await storage.getAllActivities();
      for (const act of existing) {
        const filtered = act.tabRefs.filter((r) => !chosenIds.has(r.nodeId));
        if (filtered.length !== act.tabRefs.length) {
          await storage.putActivity({ ...act, tabRefs: filtered, updatedAt: now });
        }
      }
    }

    const activity = await storage.putActivity({
      id: makeId('act'),
      name: name && name.trim() ? name.trim() : 'Untitled Activity',
      purpose,
      notes,
      progress,
      nextAction,
      status: 'active',
      tabRefs: chosen.map((t) => ({
        nodeId: t.id,
        url: t.url,
        cleanUrl: t.cleanUrl,
        title: t.title,
        favIconUrl: t.favIconUrl,
        lastChromeTabId: t.chromeTabId,
        lastActiveAt: t.lastActiveAt
      })),
      lastFocusedUrl: chosen[chosen.length - 1]?.cleanUrl || '',
      createdAt: now,
      updatedAt: now,
      lastActiveAt: chosen.length ? Math.max(...chosen.map((t) => t.lastActiveAt || now)) : now
    });

    await recomputeSuggestions();
    await storage.bumpRevision();
    return activity;
  }

  async function updateActivityMemory(activityId, patch) {
    const act = await storage.getActivity(activityId);
    if (!act) throw new Error('Activity not found');
    const updated = await storage.putActivity({
      ...act,
      name: patch.name !== undefined ? String(patch.name).trim() || act.name : act.name,
      purpose: patch.purpose !== undefined ? String(patch.purpose) : act.purpose,
      notes: patch.notes !== undefined ? String(patch.notes) : act.notes,
      progress: patch.progress !== undefined ? String(patch.progress) : act.progress,
      nextAction: patch.nextAction !== undefined ? String(patch.nextAction) : act.nextAction,
      updatedAt: Date.now()
    });
    await storage.bumpRevision();
    return updated;
  }

  async function assignTabToActivity(tabNodeId, targetActivityId) {
    const tab = await storage.getTab(tabNodeId);
    const target = await storage.getActivity(targetActivityId);
    if (!tab || !target) throw new Error('Tab or target activity not found');

    const now = Date.now();
    const activities = await storage.getAllActivities();
    const constraints = await storage.getConstraints();
    const nextCannot = [...constraints.cannotLink];
    const nextMust = [...constraints.mustLink];

    // If moved from another activity, learn cannotLink against old siblings
    for (const act of activities) {
      if (act.id === targetActivityId) continue;
      const hadTab = act.tabRefs.some((r) => r.nodeId === tab.id || r.cleanUrl === tab.cleanUrl);
      if (hadTab) {
        for (const sibling of act.tabRefs) {
          if (sibling.nodeId !== tab.id) {
            nextCannot.push(pairKey(tab.id, sibling.nodeId));
            if (tab.cleanUrl && sibling.cleanUrl) {
              nextCannot.push(pairKey(tab.cleanUrl, sibling.cleanUrl));
            }
          }
        }
        await storage.putActivity({
          ...act,
          tabRefs: act.tabRefs.filter((r) => r.nodeId !== tab.id && r.cleanUrl !== tab.cleanUrl),
          updatedAt: now
        });
      }
    }

    // Add mustLink with current target siblings
    for (const sibling of target.tabRefs) {
      if (sibling.nodeId && sibling.nodeId !== tab.id) {
        nextMust.push(pairKey(tab.id, sibling.nodeId));
        if (tab.cleanUrl && sibling.cleanUrl) {
          nextMust.push(pairKey(tab.cleanUrl, sibling.cleanUrl));
        }
      }
    }

    const existsInTarget = target.tabRefs.some(
      (r) => r.nodeId === tab.id || r.cleanUrl === tab.cleanUrl
    );
    const nextRefs = existsInTarget
      ? target.tabRefs
      : [
          ...target.tabRefs,
          {
            nodeId: tab.id,
            url: tab.url,
            cleanUrl: tab.cleanUrl,
            title: tab.title,
            favIconUrl: tab.favIconUrl,
            lastChromeTabId: tab.chromeTabId,
            lastActiveAt: tab.lastActiveAt
          }
        ];

    const updated = await storage.putActivity({
      ...target,
      tabRefs: nextRefs,
      updatedAt: now,
      lastActiveAt: Math.max(target.lastActiveAt, tab.lastActiveAt || now)
    });

    await storage.saveConstraints({
      ...constraints,
      cannotLink: nextCannot,
      mustLink: nextMust
    });
    await recomputeSuggestions();
    await storage.bumpRevision();
    return updated;
  }

  async function removeTabFromActivity(tabNodeId, activityId) {
    const act = await storage.getActivity(activityId);
    if (!act) throw new Error('Activity not found');
    const removedRef = act.tabRefs.find((r) => r.nodeId === tabNodeId || r.cleanUrl === tabNodeId);
    const remaining = act.tabRefs.filter((r) => r.nodeId !== tabNodeId && r.cleanUrl !== tabNodeId);

    if (removedRef) {
      const constraints = await storage.getConstraints();
      const nextCannot = [...constraints.cannotLink];
      for (const sib of remaining) {
        if (sib.nodeId && removedRef.nodeId) {
          nextCannot.push(pairKey(removedRef.nodeId, sib.nodeId));
        }
        if (sib.cleanUrl && removedRef.cleanUrl) {
          nextCannot.push(pairKey(removedRef.cleanUrl, sib.cleanUrl));
        }
      }
      await storage.saveConstraints({ ...constraints, cannotLink: nextCannot });
    }

    const updated = await storage.putActivity({
      ...act,
      tabRefs: remaining,
      updatedAt: Date.now()
    });
    await recomputeSuggestions();
    await storage.bumpRevision();
    return updated;
  }

  async function mergeActivities(sourceId, targetId) {
    if (sourceId === targetId) throw new Error('Cannot merge activity with itself');
    const source = await storage.getActivity(sourceId);
    const target = await storage.getActivity(targetId);
    if (!source || !target) throw new Error('Activity not found');

    const seenUrls = new Set(target.tabRefs.map((r) => r.cleanUrl || r.nodeId));
    const mergedRefs = [...target.tabRefs];
    for (const ref of source.tabRefs) {
      const key = ref.cleanUrl || ref.nodeId;
      if (!seenUrls.has(key)) {
        seenUrls.add(key);
        mergedRefs.push(ref);
      }
    }

    const mergeText = (a, b) => [a, b].map((s) => (s || '').trim()).filter(Boolean).join('\n\n');

    const updated = await storage.putActivity({
      ...target,
      purpose: mergeText(target.purpose, source.purpose),
      notes: mergeText(target.notes, source.notes),
      progress: mergeText(target.progress, source.progress),
      nextAction: target.nextAction || source.nextAction,
      tabRefs: mergedRefs,
      lastActiveAt: Math.max(target.lastActiveAt, source.lastActiveAt),
      updatedAt: Date.now()
    });

    await storage.deleteActivity(sourceId);
    await recomputeSuggestions();
    await storage.bumpRevision();
    return updated;
  }

  async function separateActivity(activityId, tabNodeIdsToSplit, newName = '') {
    const act = await storage.getActivity(activityId);
    if (!act) throw new Error('Activity not found');
    const splitSet = new Set(tabNodeIdsToSplit);
    const splitRefs = act.tabRefs.filter((r) => splitSet.has(r.nodeId) || splitSet.has(r.cleanUrl));
    const keepRefs = act.tabRefs.filter((r) => !splitSet.has(r.nodeId) && !splitSet.has(r.cleanUrl));
    if (!splitRefs.length || !keepRefs.length) {
      throw new Error('Select a subset of tabs to separate');
    }

    // Record cannotLink between separated and remaining groups
    const constraints = await storage.getConstraints();
    const nextCannot = [...constraints.cannotLink];
    for (const s of splitRefs) {
      for (const k of keepRefs) {
        if (s.nodeId && k.nodeId) nextCannot.push(pairKey(s.nodeId, k.nodeId));
        if (s.cleanUrl && k.cleanUrl) nextCannot.push(pairKey(s.cleanUrl, k.cleanUrl));
      }
    }
    await storage.saveConstraints({ ...constraints, cannotLink: nextCannot });

    const now = Date.now();
    await storage.putActivity({ ...act, tabRefs: keepRefs, updatedAt: now });
    const newAct = await storage.putActivity({
      id: makeId('act'),
      name: newName.trim() || `${act.name} (Split)`,
      purpose: '',
      notes: '',
      progress: '',
      nextAction: '',
      status: act.status,
      tabRefs: splitRefs,
      lastFocusedUrl: splitRefs[0]?.cleanUrl || '',
      createdAt: now,
      updatedAt: now,
      lastActiveAt: Math.max(...splitRefs.map((r) => r.lastActiveAt || now))
    });

    await recomputeSuggestions();
    await storage.bumpRevision();
    return newAct;
  }

  async function pauseActivity(activityId) {
    const act = await storage.getActivity(activityId);
    if (!act) throw new Error('Activity not found');
    const updated = await storage.putActivity({
      ...act,
      status: 'paused',
      updatedAt: Date.now()
    });
    await storage.bumpRevision();
    return updated;
  }

  async function deleteActivity(activityId) {
    await storage.deleteActivity(activityId);
    await recomputeSuggestions();
    await storage.bumpRevision();
    return true;
  }

  /**
   * Resumes an activity:
   * 1. Reuses existing open tabs matching cleanUrl (no duplicates)
   * 2. Restores missing tabs via chrome.tabs.create
   * 3. Activates previously focused tab (or first tab) and focuses its window
   */
  async function resumeActivity(activityId) {
    const act = await storage.getActivity(activityId);
    if (!act) throw new Error('Activity not found');
    if (!chromeApi?.tabs) throw new Error('Chrome Tabs API unavailable');

    const liveTabs = await chromeApi.tabs.query({});
    const liveByCleanUrl = new Map();
    for (const lt of liveTabs) {
      const parsed = parseTabUrl(lt.url);
      if (!parsed.isInternal && parsed.cleanUrl && !liveByCleanUrl.has(parsed.cleanUrl)) {
        liveByCleanUrl.set(parsed.cleanUrl, lt);
      }
    }

    let currentWindowId = null;
    try {
      const curWin = await chromeApi.windows?.getLastFocused?.();
      currentWindowId = curWin?.id ?? null;
    } catch {
      currentWindowId = null;
    }

    let reusedCount = 0;
    let restoredCount = 0;
    let targetFocusTab = null;
    const updatedRefs = [];

    for (const ref of act.tabRefs) {
      const refClean = ref.cleanUrl || parseTabUrl(ref.url).cleanUrl;
      const existingLive = liveByCleanUrl.get(refClean);
      let liveTab = existingLive;

      if (existingLive) {
        reusedCount += 1;
      } else if (ref.url && !parseTabUrl(ref.url).isInternal) {
        liveTab = await chromeApi.tabs.create({
          url: ref.url,
          active: false,
          ...(currentWindowId ? { windowId: currentWindowId } : {})
        });
        liveByCleanUrl.set(refClean, liveTab);
        restoredCount += 1;
        // Reconcile new chromeTabId into tracker storage
        if (tracker && liveTab) {
          await tracker.upsertNodeForChromeTab(liveTab, { markOpen: true });
        }
      }

      if (liveTab) {
        if (
          (act.lastFocusedUrl && refClean === act.lastFocusedUrl) ||
          !targetFocusTab
        ) {
          targetFocusTab = liveTab;
        }
      }

      updatedRefs.push({
        ...ref,
        lastChromeTabId: liveTab?.id ?? ref.lastChromeTabId,
        lastActiveAt: Date.now()
      });
    }

    if (targetFocusTab?.id) {
      await chromeApi.tabs.update(targetFocusTab.id, { active: true });
      if (targetFocusTab.windowId && chromeApi.windows?.update) {
        await chromeApi.windows.update(targetFocusTab.windowId, { focused: true }).catch(() => {});
      }
    }

    const now = Date.now();
    const updated = await storage.putActivity({
      ...act,
      status: 'active',
      tabRefs: updatedRefs,
      lastActiveAt: now,
      updatedAt: now
    });

    await storage.bumpRevision();
    return {
      activity: updated,
      reusedCount,
      restoredCount,
      activatedTabId: targetFocusTab?.id ?? null
    };
  }

  async function focusTab(tabNodeOrRef) {
    if (!chromeApi?.tabs) return false;
    const liveTabs = await chromeApi.tabs.query({});
    const clean = tabNodeOrRef.cleanUrl || parseTabUrl(tabNodeOrRef.url).cleanUrl;
    const match =
      liveTabs.find((t) => t.id === tabNodeOrRef.chromeTabId || t.id === tabNodeOrRef.lastChromeTabId) ||
      liveTabs.find((t) => parseTabUrl(t.url).cleanUrl === clean);

    if (match) {
      await chromeApi.tabs.update(match.id, { active: true });
      if (match.windowId && chromeApi.windows?.update) {
        await chromeApi.windows.update(match.windowId, { focused: true }).catch(() => {});
      }
      return { focused: true, restored: false, tabId: match.id };
    }
    if (tabNodeOrRef.url && !parseTabUrl(tabNodeOrRef.url).isInternal) {
      const created = await chromeApi.tabs.create({ url: tabNodeOrRef.url, active: true });
      return { focused: true, restored: true, tabId: created.id };
    }
    return { focused: false, restored: false };
  }

  async function getDashboardState() {
    const settings = await storage.getSettings();
    const allTabs = await storage.getAllTabs();
    const events = await storage.getAllEvents();
    const activities = await storage.getAllActivities();
    const suggestions = await storage.getSuggestions();

    const openTabsByNodeId = new Map();
    const openTabsByUrl = new Map();
    for (const t of allTabs) {
      if (t.isOpen) {
        openTabsByNodeId.set(t.id, t);
        if (t.cleanUrl) openTabsByUrl.set(t.cleanUrl, t);
      }
    }

    const enrichActivity = (act) => ({
      ...act,
      tabRefs: act.tabRefs.map((ref) => {
        const live = openTabsByNodeId.get(ref.nodeId) || openTabsByUrl.get(ref.cleanUrl);
        return {
          ...ref,
          isOpen: Boolean(live),
          liveChromeTabId: live?.chromeTabId ?? null,
          title: live?.title || ref.title,
          favIconUrl: live?.favIconUrl || ref.favIconUrl
        };
      }),
      openTabCount: act.tabRefs.filter(
        (ref) => openTabsByNodeId.has(ref.nodeId) || openTabsByUrl.has(ref.cleanUrl)
      ).length
    });

    const enrichedActivities = activities
      .map(enrichActivity)
      .sort((a, b) => b.lastActiveAt - a.lastActiveAt);

    const activeActivities = enrichedActivities.filter((a) => a.status === 'active');
    const pausedActivities = enrichedActivities.filter((a) => a.status === 'paused');

    const claimedIds = new Set();
    const claimedUrls = new Set();
    for (const act of activities) {
      for (const ref of act.tabRefs) {
        if (ref.nodeId) claimedIds.add(ref.nodeId);
        if (ref.cleanUrl) claimedUrls.add(ref.cleanUrl);
      }
    }

    const suggestedIds = new Set(suggestions.flatMap((s) => s.tabIds));
    const tabMap = new Map(allTabs.map((t) => [t.id, t]));

    const enrichedSuggestions = suggestions
      .map((s) => ({
        ...s,
        tabs: s.tabIds.map((id) => tabMap.get(id)).filter(Boolean)
      }))
      .filter((s) => s.tabs.length >= 2)
      .sort((a, b) => b.confidence - a.confidence);

    const unassignedTabs = allTabs
      .filter(
        (t) =>
          t.isOpen &&
          !claimedIds.has(t.id) &&
          !claimedUrls.has(t.cleanUrl) &&
          !suggestedIds.has(t.id)
      )
      .sort((a, b) => b.lastActiveAt - a.lastActiveAt);

    const unassignedHints = await computeUnassignedHints(
      unassignedTabs,
      activeActivities,
      allTabs,
      events
    );

    return {
      settings,
      activeActivities,
      pausedActivities,
      suggestions: enrichedSuggestions,
      unassignedTabs: unassignedTabs.map((t) => ({
        ...t,
        domain: parseTabUrl(t.url).domain,
        hint: unassignedHints[t.id] || null
      })),
      stats: {
        totalTrackedTabs: allTabs.length,
        openTrackedTabs: allTabs.filter((t) => t.isOpen).length,
        totalEvents: events.length
      }
    };
  }

  return {
    recomputeSuggestions,
    acceptSuggestion,
    rejectSuggestion,
    createActivity,
    updateActivityMemory,
    assignTabToActivity,
    removeTabFromActivity,
    mergeActivities,
    separateActivity,
    pauseActivity,
    deleteActivity,
    resumeActivity,
    focusTab,
    getDashboardState
  };
}
