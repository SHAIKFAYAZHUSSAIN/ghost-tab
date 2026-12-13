/**
 * Ghost Tab — Ghost Graph Engine
 * Pure, local-first, zero-network behavioural + temporal + semantic tab clustering.
 * Implements V1 (Time+Domain), V2 (Behaviour Graph + Louvain), and V3 (Hybrid Ghost Graph).
 */

import Graph from 'graphology';
import louvain from 'graphology-communities-louvain';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'he',
  'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the', 'to', 'was', 'were', 'will',
  'with', 'you', 'your', 'how', 'what', 'why', 'when', 'where', 'who', 'which',
  'home', 'page', 'index', 'html', 'htm', 'php', 'asp', 'aspx', 'www', 'com',
  'org', 'net', 'io', 'edu', 'gov', 'dev', 'app', 'docs', 'doc', 'documentation',
  'getting', 'started', 'introduction', 'intro', 'overview', 'guide', 'tutorial',
  'readme', 'md', 'watch', 'search', 'results', 'view', 'edit', 'new', 'tab',
  'untitled', 'loading', 'login', 'sign', 'signin', 'signup', 'http', 'https'
]);

const KNOWN_UTILITY_DOMAINS = new Set([
  'mail.google.com',
  'calendar.google.com',
  'outlook.live.com',
  'outlook.office.com',
  'slack.com',
  'discord.com',
  'web.whatsapp.com',
  'teams.microsoft.com'
]);

const SEARCH_DOMAINS = new Set([
  'www.google.com',
  'google.com',
  'duckduckgo.com',
  'www.bing.com',
  'bing.com',
  'search.brave.com'
]);

/**
 * Extract normalized URL, domain, and path/query tokens safely without keeping secret tokens.
 */
export function parseTabUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { domain: '', registeredDomain: '', pathTokens: [], cleanUrl: '', isInternal: true };
  }
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol === 'chrome:' ||
      parsed.protocol === 'chrome-extension:' ||
      parsed.protocol === 'about:' ||
      parsed.protocol === 'edge:'
    ) {
      return {
        domain: parsed.hostname || parsed.protocol,
        registeredDomain: parsed.hostname || parsed.protocol,
        pathTokens: [],
        cleanUrl: rawUrl,
        isInternal: true
      };
    }
    const domain = parsed.hostname.toLowerCase();
    const parts = domain.split('.').filter(Boolean);
    const registeredDomain =
      parts.length >= 2 ? parts.slice(-2).join('.') : domain;

    // Strip potentially sensitive query params before tokenization/storage
    const sensitiveParams = new Set([
      'token', 'access_token', 'id_token', 'refresh_token', 'auth', 'code',
      'key', 'api_key', 'apikey', 'secret', 'password', 'passwd', 'session',
      'sid', 'jwt', 'sig', 'signature', 'state', 'nonce'
    ]);
    const safeParams = [];
    for (const [k, v] of parsed.searchParams.entries()) {
      const kl = k.toLowerCase();
      if (!sensitiveParams.has(kl)) {
        safeParams.push(`${k}=${v}`);
      }
    }

    const pathRaw = `${parsed.pathname} ${safeParams.join(' ')}`;
    const pathTokens = tokenizeText(pathRaw);
    const cleanQuery = safeParams.length ? `?${safeParams.join('&')}` : '';
    return {
      domain,
      registeredDomain,
      pathTokens,
      cleanUrl: `${parsed.origin}${parsed.pathname}${cleanQuery}`,
      isInternal: false
    };
  } catch {
    return { domain: '', registeredDomain: '', pathTokens: [], cleanUrl: rawUrl, isInternal: true };
  }
}

export function tokenizeText(text) {
  if (!text || typeof text !== 'string') return [];
  const raw = text
    .toLowerCase()
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^a-z0-9]+/g)
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok) && !/^\d+$/.test(tok));
  return raw;
}

export function charTrigrams(text) {
  const cleaned = (text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const grams = new Map();
  if (cleaned.length < 3) return grams;
  for (let i = 0; i <= cleaned.length - 3; i++) {
    const g = cleaned.slice(i, i + 3);
    if (g.trim().length < 2) continue;
    grams.set(g, (grams.get(g) || 0) + 1);
  }
  return grams;
}

export function cosineMaps(mapA, mapB) {
  if (!mapA || !mapB || mapA.size === 0 || mapB.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of mapA.entries()) {
    normA += v * v;
    if (mapB.has(k)) {
      dot += v * mapB.get(k);
    }
  }
  for (const v of mapB.values()) {
    normB += v * v;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function pairKey(a, b) {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

/**
 * Connected components over nodes + adjacency edge pairs.
 */
function connectedComponents(nodeIds, edges) {
  const parent = new Map();
  for (const id of nodeIds) parent.set(id, id);
  const find = (x) => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(x) !== r) {
      const next = parent.get(x);
      parent.set(x, r);
      x = next;
    }
    return r;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const { source, target } of edges) {
    if (parent.has(source) && parent.has(target)) {
      union(source, target);
    }
  }
  const groups = new Map();
  for (const id of nodeIds) {
    const root = find(id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(id);
  }
  return Array.from(groups.values());
}

/**
 * Compute per-tab semantic representation (TF-IDF token weights + char trigrams).
 */
export function buildSemanticIndex(tabs) {
  const docFreq = new Map();
  const tabTokens = new Map();
  const tabInfo = new Map();

  for (const tab of tabs) {
    const urlInfo = parseTabUrl(tab.url);
    const titleTokens = tokenizeText(tab.title || '');
    // Weight title tokens 2x vs path tokens 1x; exclude pure domain tokens to avoid domain over-grouping
    const combined = [...titleTokens, ...titleTokens, ...urlInfo.pathTokens];
    const unique = new Set(combined);
    for (const tok of unique) {
      docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
    }
    tabTokens.set(tab.id, combined);
    tabInfo.set(tab.id, {
      ...urlInfo,
      titleTokens,
      trigrams: charTrigrams(`${tab.title || ''} ${urlInfo.pathTokens.join(' ')}`)
    });
  }

  const N = Math.max(tabs.length, 1);
  const tfidfVectors = new Map();
  for (const tab of tabs) {
    const toks = tabTokens.get(tab.id) || [];
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    const vec = new Map();
    for (const [t, count] of tf.entries()) {
      const idf = Math.log(1 + N / (1 + (docFreq.get(t) || 0)));
      vec.set(t, count * idf);
    }
    tfidfVectors.set(tab.id, vec);
  }

  return { tfidfVectors, tabInfo };
}

/**
 * Extract behavioural & temporal statistics from browsing events.
 * Events format: { type: 'activated'|'created'|'updated'|'closed', tabId, timestamp, openerTabId?, dwellMs? }
 */
export function extractBehaviourSignals(tabs, events) {
  const tabIds = new Set(tabs.map((t) => t.id));
  const sortedEvents = [...events]
    .filter((e) => tabIds.has(e.tabId))
    .sort((a, b) => a.timestamp - b.timestamp);

  // Build ordered visit sequence with inferred dwell time when not provided
  const visits = [];
  for (let i = 0; i < sortedEvents.length; i++) {
    const ev = sortedEvents[i];
    if (ev.type !== 'activated' && ev.type !== 'created') continue;
    let dwellMs = ev.dwellMs;
    if (dwellMs == null) {
      const next = sortedEvents.slice(i + 1).find((n) => n.type === 'activated' || n.type === 'closed');
      dwellMs = next ? Math.max(0, next.timestamp - ev.timestamp) : 15000;
    }
    // Collapse consecutive duplicate activations of the same tab within 5s
    const prev = visits[visits.length - 1];
    if (prev && prev.tabId === ev.tabId && ev.timestamp - prev.timestamp < 5000) {
      prev.dwellMs += dwellMs;
      continue;
    }
    visits.push({ tabId: ev.tabId, timestamp: ev.timestamp, dwellMs });
  }

  const directTransitions = new Map(); // pairKey -> score
  const returnLoops = new Map(); // pairKey -> count
  const windowCoVisits = new Map(); // pairKey -> score
  const openerLinks = new Map(); // pairKey -> 1
  const visitTimes = new Map(); // tabId -> number[]
  const sessionIdsByTab = new Map(); // tabId -> Set<number>
  const neighborSet = new Map(); // tabId -> Set<tabId>
  const totalDwellByTab = new Map(); // tabId -> number
  const visitCountByTab = new Map(); // tabId -> number

  const SESSION_GAP_MS = 30 * 60 * 1000; // 30 min gap defines a distinct browsing session
  let currentSession = 0;
  let lastVisitTs = visits.length ? visits[0].timestamp : 0;

  for (const v of visits) {
    if (v.timestamp - lastVisitTs > SESSION_GAP_MS) {
      currentSession += 1;
    }
    lastVisitTs = v.timestamp;

    if (!visitTimes.has(v.tabId)) visitTimes.set(v.tabId, []);
    visitTimes.get(v.tabId).push(v.timestamp);

    if (!sessionIdsByTab.has(v.tabId)) sessionIdsByTab.set(v.tabId, new Set());
    sessionIdsByTab.get(v.tabId).add(currentSession);

    totalDwellByTab.set(v.tabId, (totalDwellByTab.get(v.tabId) || 0) + v.dwellMs);
    visitCountByTab.set(v.tabId, (visitCountByTab.get(v.tabId) || 0) + 1);
  }

  // Also include tab.lastActiveAt and tab.createdAt if visits are sparse
  for (const t of tabs) {
    if (!visitTimes.has(t.id)) visitTimes.set(t.id, []);
    if (t.lastActiveAt) visitTimes.get(t.id).push(t.lastActiveAt);
    if (t.createdAt) visitTimes.get(t.id).push(t.createdAt);
    if (t.openerTabId && tabIds.has(t.openerTabId) && t.openerTabId !== t.id) {
      openerLinks.set(pairKey(t.id, t.openerTabId), 1);
    }
  }

  const addNeighbor = (a, b) => {
    if (!neighborSet.has(a)) neighborSet.set(a, new Set());
    if (!neighborSet.has(b)) neighborSet.set(b, new Set());
    neighborSet.get(a).add(b);
    neighborSet.get(b).add(a);
  };

  // Direct transitions + transient pass-through filtering (< 2.5s dwell)
  // If user jumps A -> T (1.5s) -> B, discount T and add weak bridge A <-> B
  for (let i = 0; i < visits.length - 1; i++) {
    const curr = visits[i];
    const next = visits[i + 1];
    if (curr.tabId === next.tabId) continue;

    const dt = next.timestamp - curr.timestamp;
    if (dt > 45 * 60 * 1000) continue; // Ignore transitions across huge idle gaps (> 45 min)

    const isTransientCurr = curr.dwellMs < 2500;
    const isTransientNext = next.dwellMs < 2500;
    const weight = isTransientCurr || isTransientNext ? 0.2 : 1.0;

    const pk = pairKey(curr.tabId, next.tabId);
    directTransitions.set(pk, (directTransitions.get(pk) || 0) + weight);
    if (weight >= 0.5) {
      addNeighbor(curr.tabId, next.tabId);
    }

    // Check skip-1 transition across transient tab
    if (isTransientNext && i + 2 < visits.length) {
      const after = visits[i + 2];
      if (after.tabId !== curr.tabId && after.timestamp - curr.timestamp <= 10 * 60 * 1000) {
        const skipPk = pairKey(curr.tabId, after.tabId);
        directTransitions.set(skipPk, (directTransitions.get(skipPk) || 0) + 0.7);
        addNeighbor(curr.tabId, after.tabId);
      }
    }

    // Return-trip motif: A -> B -> A or A -> B -> C -> A
    if (i + 2 < visits.length && visits[i + 2].tabId === curr.tabId && visits[i + 2].timestamp - curr.timestamp <= 20 * 60 * 1000) {
      returnLoops.set(pk, (returnLoops.get(pk) || 0) + 1);
    }
  }

  // Sliding co-visit window (5 steps within 15 minutes)
  const WINDOW = 5;
  for (let i = 0; i < visits.length; i++) {
    if (visits[i].dwellMs < 2000) continue;
    for (let j = i + 1; j < Math.min(visits.length, i + WINDOW); j++) {
      if (visits[i].tabId === visits[j].tabId) continue;
      if (visits[j].dwellMs < 2000) continue;
      const dt = visits[j].timestamp - visits[i].timestamp;
      if (dt > 15 * 60 * 1000) break;
      const decay = 1 / (1 + (j - i - 1) * 0.6);
      const pk = pairKey(visits[i].tabId, visits[j].tabId);
      windowCoVisits.set(pk, (windowCoVisits.get(pk) || 0) + decay);
    }
  }

  // Hub detection: structural bridge hubs have high degree AND low local clustering coefficient
  // (unlike a dense core anchor tab whose neighbors also connect to each other).
  const hubPenaltyByTab = new Map();
  const isHubTab = new Map();
  const totalTabs = Math.max(tabs.length, 1);

  for (const t of tabs) {
    const { domain } = parseTabUrl(t.url);
    const knownUtility = KNOWN_UTILITY_DOMAINS.has(domain);
    const isSearch = SEARCH_DOMAINS.has(domain);
    const nonUtilityNeighbors = Array.from(neighborSet.get(t.id) || []).filter((nid) => {
      const nt = tabs.find((x) => x.id === nid);
      if (!nt) return false;
      const nd = parseTabUrl(nt.url).domain;
      return !KNOWN_UTILITY_DOMAINS.has(nd) && !SEARCH_DOMAINS.has(nd);
    });
    const deg = nonUtilityNeighbors.length;
    const avgDwell = (totalDwellByTab.get(t.id) || 0) / Math.max(visitCountByTab.get(t.id) || 1, 1);

    let lcc = 1;
    if (deg >= 2) {
      let links = 0;
      for (let i = 0; i < deg; i++) {
        const ni = neighborSet.get(nonUtilityNeighbors[i]);
        if (!ni) continue;
        for (let j = i + 1; j < deg; j++) {
          if (ni.has(nonUtilityNeighbors[j])) links += 1;
        }
      }
      lcc = (2 * links) / (deg * (deg - 1));
    }

    const highDegreeBridgeHub = deg >= 6 && deg / totalTabs >= 0.30 && lcc < 0.30;
    const searchHub = isSearch && (neighborSet.get(t.id)?.size || 0) >= 2;
    const transientOnly = (visitCountByTab.get(t.id) || 0) <= 1 && avgDwell < 2500;

    if (knownUtility || highDegreeBridgeHub || searchHub) {
      isHubTab.set(t.id, true);
      hubPenaltyByTab.set(t.id, knownUtility ? 0.08 : 0.20);
    } else if (transientOnly) {
      isHubTab.set(t.id, true);
      hubPenaltyByTab.set(t.id, 0.22);
    } else {
      isHubTab.set(t.id, false);
      hubPenaltyByTab.set(t.id, 1.0);
    }
  }

  return {
    visits,
    directTransitions,
    returnLoops,
    windowCoVisits,
    openerLinks,
    visitTimes,
    sessionIdsByTab,
    hubPenaltyByTab,
    isHubTab,
    visitCountByTab,
    totalDwellByTab
  };
}

/**
 * V1: Time and Domain Baseline
 * Connects tabs sharing a registered domain OR opened/visited within 120 seconds.
 */
export function clusterV1TimeDomain(tabs, events = []) {
  const { visitTimes } = extractBehaviourSignals(tabs, events);
  const parsed = new Map(tabs.map((t) => [t.id, parseTabUrl(t.url)]));
  const edges = [];

  for (let i = 0; i < tabs.length; i++) {
    for (let j = i + 1; j < tabs.length; j++) {
      const a = tabs[i];
      const b = tabs[j];
      const pa = parsed.get(a.id);
      const pb = parsed.get(b.id);
      if (pa.isInternal || pb.isInternal) continue;

      const sameDomain = pa.registeredDomain && pa.registeredDomain === pb.registeredDomain;
      const timesA = visitTimes.get(a.id) || [];
      const timesB = visitTimes.get(b.id) || [];
      let minDt = Infinity;
      for (const ta of timesA) {
        for (const tb of timesB) {
          minDt = Math.min(minDt, Math.abs(ta - tb));
        }
      }
      const closeInTime = minDt <= 120 * 1000;
      if (sameDomain || closeInTime) {
        edges.push({ source: a.id, target: b.id, weight: sameDomain ? 0.8 : 0.6 });
      }
    }
  }

  const comps = connectedComponents(
    tabs.map((t) => t.id),
    edges
  );
  return formatClustersResult(tabs, comps, edges, new Map());
}

/**
 * V2: Behaviour-Graph Grouping (Transition Graph + Hub Filtering + Louvain)
 */
export function clusterV2BehaviourGraph(tabs, events = [], options = {}) {
  const resolution = options.resolution ?? 1.05;
  const minEdgeWeight = options.minEdgeWeight ?? 0.20;
  const signals = extractBehaviourSignals(tabs, events);
  const edges = [];

  for (let i = 0; i < tabs.length; i++) {
    for (let j = i + 1; j < tabs.length; j++) {
      const a = tabs[i];
      const b = tabs[j];
      const bScore = computeBehaviourScore(a.id, b.id, signals);
      if (bScore >= minEdgeWeight) {
        edges.push({ source: a.id, target: b.id, weight: bScore });
      }
    }
  }

  const comps = runLouvainOnEdges(tabs, edges, {
    resolution,
    minCohesion: 0.18,
    hubTabMap: signals.isHubTab
  });
  return formatClustersResult(tabs, comps, edges, signals.isHubTab);
}

/**
 * V3: Hybrid Ghost Graph
 * S(i,j) = wB * B(i,j) + wT * T(i,j) + wM * M(i,j)
 * Includes hub dampening, cross-session co-revisit temporal boost,
 * domain-non-proof semantic weighting, user constraints, Louvain clustering,
 * hysteresis stability, and explicit confidence/uncertainty scoring.
 */
export function clusterV3HybridGraph(tabs, events = [], constraints = {}, options = {}) {
  const wB = options.wB ?? 0.50;
  const wT = options.wT ?? 0.20;
  const wM = options.wM ?? 0.30;
  const minEdgeWeight = options.minEdgeWeight ?? 0.24;
  const resolution = options.resolution ?? 1.15;
  const minCohesion = options.minCohesion ?? 0.22;

  const signals = extractBehaviourSignals(tabs, events);
  const semantic = buildSemanticIndex(tabs);

  const cannotLink = new Set(constraints.cannotLink || []);
  const mustLink = new Set(constraints.mustLink || []);
  const previousAssignments = constraints.previousAssignments || new Map();

  const edges = [];
  const edgeBreakdown = new Map();

  for (let i = 0; i < tabs.length; i++) {
    for (let j = i + 1; j < tabs.length; j++) {
      const a = tabs[i];
      const b = tabs[j];
      const pk = pairKey(a.id, b.id);
      const sigPair =
        a.url && b.url
          ? pairKey(parseTabUrl(a.url).cleanUrl, parseTabUrl(b.url).cleanUrl)
          : null;

      if (cannotLink.has(pk) || (sigPair && cannotLink.has(sigPair))) {
        continue;
      }

      const B = computeBehaviourScore(a.id, b.id, signals);
      const T = computeTemporalScore(a.id, b.id, signals);
      const M = computeSemanticScore(a.id, b.id, semantic);

      let S = wB * B + wT * T + wM * M;

      // Apply hub dampening if either node is a high-entropy utility/hub tab
      const hubFactor = Math.min(
        signals.hubPenaltyByTab.get(a.id) ?? 1.0,
        signals.hubPenaltyByTab.get(b.id) ?? 1.0
      );
      if (hubFactor < 1.0) {
        S *= hubFactor;
      }

      // Guard: pure semantic similarity with zero behaviour AND huge time gap cannot alone force strong edges unless very high
      if (B === 0 && T < 0.08 && M < 0.65) {
        S *= 0.65;
      }

      // Guard against absorbing single-visit orphan/unrelated tabs that merely appeared adjacent in time
      const visitsA = signals.visitCountByTab.get(a.id) || 0;
      const visitsB = signals.visitCountByTab.get(b.id) || 0;
      const hasOpener = (signals.openerLinks.get(pk) || 0) > 0;
      const hasLoop = (signals.returnLoops.get(pk) || 0) > 0;
      if ((visitsA <= 1 || visitsB <= 1) && !hasOpener && !hasLoop && M < 0.14) {
        S *= 0.35;
      }

      if (mustLink.has(pk) || (sigPair && mustLink.has(sigPair))) {
        S = Math.max(S, 0.88);
      }

      // Hysteresis bonus: gently preserve edges that were previously in the same cluster
      const prevA = previousAssignments.get(a.id);
      const prevB = previousAssignments.get(b.id);
      if (prevA && prevB && prevA === prevB && S >= minEdgeWeight * 0.8) {
        S = Math.min(1, S + 0.05);
      }

      if (S >= minEdgeWeight) {
        edges.push({ source: a.id, target: b.id, weight: Number(S.toFixed(4)) });
        edgeBreakdown.set(pk, { B, T, M, S });
      }
    }
  }

  const comps = runLouvainOnEdges(tabs, edges, {
    resolution,
    minCohesion,
    hubTabMap: signals.isHubTab
  });

  return formatClustersResult(tabs, comps, edges, signals.isHubTab, edgeBreakdown);
}

export function computeBehaviourScore(idA, idB, signals) {
  const pk = pairKey(idA, idB);
  const direct = signals.directTransitions.get(pk) || 0;
  const loops = signals.returnLoops.get(pk) || 0;
  const coVisit = signals.windowCoVisits.get(pk) || 0;
  const opener = signals.openerLinks.get(pk) || 0;

  const raw = direct * 0.45 + loops * 0.65 + coVisit * 0.25 + opener * 0.55;
  if (raw <= 0) return 0;
  return Math.min(1, 1 - Math.exp(-raw / 1.4));
}

export function computeTemporalScore(idA, idB, signals) {
  const timesA = signals.visitTimes.get(idA) || [];
  const timesB = signals.visitTimes.get(idB) || [];
  if (!timesA.length || !timesB.length) return 0;

  let minGapMs = Infinity;
  let closeHits = 0;
  for (const ta of timesA) {
    for (const tb of timesB) {
      const gap = Math.abs(ta - tb);
      if (gap < minGapMs) minGapMs = gap;
      if (gap <= 10 * 60 * 1000) closeHits += 1;
    }
  }

  // Short-term proximity (tau = 12 min)
  const proximity = Math.exp(-minGapMs / (12 * 60 * 1000));
  // Cross-session co-revisit Jaccard (handles resumed activities across hours/days!)
  const sessA = signals.sessionIdsByTab.get(idA) || new Set();
  const sessB = signals.sessionIdsByTab.get(idB) || new Set();
  let intersection = 0;
  for (const s of sessA) if (sessB.has(s)) intersection += 1;
  const union = sessA.size + sessB.size - intersection;
  const sessionJaccard = union > 0 ? intersection / union : 0;
  const repeatFactor = Math.min(1, closeHits / 3);

  return Math.min(1, 0.45 * proximity + 0.35 * sessionJaccard + 0.20 * repeatFactor);
}

export function computeSemanticScore(idA, idB, semantic) {
  const vecA = semantic.tfidfVectors.get(idA);
  const vecB = semantic.tfidfVectors.get(idB);
  const infoA = semantic.tabInfo.get(idA);
  const infoB = semantic.tabInfo.get(idB);
  if (!infoA || !infoB || infoA.isInternal || infoB.isInternal) return 0;

  const tfidfCos = cosineMaps(vecA, vecB);
  const trigramCos = cosineMaps(infoA.trigrams, infoB.trigrams);
  const lexical = 0.65 * tfidfCos + 0.35 * trigramCos;

  // Same domain alone is NOT proof of same activity: only add tiny tiebreaker if lexical > 0.12
  const sameRegDomain =
    infoA.registeredDomain &&
    infoA.registeredDomain === infoB.registeredDomain &&
    lexical > 0.12;
  const domainBoost = sameRegDomain ? 0.05 : 0;

  return Math.min(1, lexical + domainBoost);
}

function runLouvainOnEdges(tabs, edges, { resolution = 1.15, minCohesion = 0.20, hubTabMap = new Map() }) {
  const graph = new Graph({ type: 'undirected' });
  const activeNodes = new Set();

  for (const e of edges) {
    if (hubTabMap.get(e.source) || hubTabMap.get(e.target)) {
      // Only include hub edges if very strong; otherwise keep hubs out of task merging
      if (e.weight < 0.55) continue;
    }
    if (!graph.hasNode(e.source)) graph.addNode(e.source);
    if (!graph.hasNode(e.target)) graph.addNode(e.target);
    if (!graph.hasEdge(e.source, e.target)) {
      graph.addEdge(e.source, e.target, { weight: e.weight });
    }
    activeNodes.add(e.source);
    activeNodes.add(e.target);
  }

  if (graph.order === 0 || graph.size === 0) {
    return tabs.map((t) => [t.id]);
  }

  // Run Louvain deterministically with fixed RNG seed via randomWalk: false + detailed stats
  const communities = louvain(graph, {
    getEdgeWeight: 'weight',
    resolution,
    randomWalk: false
  });

  const byComm = new Map();
  for (const [nodeId, commId] of Object.entries(communities)) {
    if (!byComm.has(commId)) byComm.set(commId, []);
    byComm.get(commId).push(nodeId);
  }

  // Validate internal cohesion of each community; split or demote weak ones
  const edgeMap = new Map(edges.map((e) => [pairKey(e.source, e.target), e.weight]));
  const finalClusters = [];
  const assigned = new Set();

  for (const members of byComm.values()) {
    if (members.length < 2) continue;

    // Split disconnected subcomponents inside a community if any
    const subEdges = edges.filter(
      (e) => members.includes(e.source) && members.includes(e.target)
    );
    const subComps = connectedComponents(members, subEdges);

    for (const comp of subComps) {
      if (comp.length < 2) continue;
      let sumW = 0;
      let possible = 0;
      let activeEdges = 0;
      for (let i = 0; i < comp.length; i++) {
        for (let j = i + 1; j < comp.length; j++) {
          possible += 1;
          const w = edgeMap.get(pairKey(comp[i], comp[j])) || 0;
          if (w > 0) {
            sumW += w;
            activeEdges += 1;
          }
        }
      }
      const density = activeEdges / Math.max(possible, 1);
      const meanWeight = activeEdges > 0 ? sumW / activeEdges : 0;
      const cohesion = 0.65 * meanWeight + 0.35 * density;

      if (cohesion >= minCohesion) {
        finalClusters.push(comp);
        for (const id of comp) assigned.add(id);
      }
    }
  }

  for (const t of tabs) {
    if (!assigned.has(t.id)) {
      finalClusters.push([t.id]);
    }
  }

  return finalClusters;
}

function formatClustersResult(tabs, components, edges, hubTabMap, edgeBreakdown = new Map()) {
  const tabMap = new Map(tabs.map((t) => [t.id, t]));
  const edgeMap = new Map(edges.map((e) => [pairKey(e.source, e.target), e.weight]));

  const clusters = [];
  const unassigned = [];
  const assignmentMap = new Map();

  let clusterIdx = 1;
  for (const comp of components) {
    if (comp.length < 2) {
      const tid = comp[0];
      unassigned.push(tid);
      assignmentMap.set(tid, null);
      continue;
    }

    let internalWeightSum = 0;
    let internalEdgeCount = 0;
    const possiblePairs = (comp.length * (comp.length - 1)) / 2;

    for (let i = 0; i < comp.length; i++) {
      for (let j = i + 1; j < comp.length; j++) {
        const w = edgeMap.get(pairKey(comp[i], comp[j])) || 0;
        if (w > 0) {
          internalWeightSum += w;
          internalEdgeCount += 1;
        }
      }
    }

    const avgEdge = internalEdgeCount > 0 ? internalWeightSum / internalEdgeCount : 0;
    const density = internalEdgeCount / Math.max(possiblePairs, 1);
    const confidence = Number(Math.min(0.99, 0.6 * avgEdge + 0.4 * density).toFixed(3));
    const uncertainty =
      confidence >= 0.62 ? 'high' : confidence >= 0.42 ? 'medium' : 'low';

    const clusterId = `cluster_${clusterIdx++}`;
    const suggestedName = inferActivityName(comp.map((id) => tabMap.get(id)).filter(Boolean));
    for (const tid of comp) assignmentMap.set(tid, clusterId);

    clusters.push({
      id: clusterId,
      suggestedName,
      tabIds: comp,
      confidence,
      uncertainty,
      avgEdge: Number(avgEdge.toFixed(3)),
      density: Number(density.toFixed(3))
    });
  }

  return {
    clusters,
    unassigned,
    assignmentMap,
    edges,
    edgeBreakdown,
    hubTabs: Array.from(hubTabMap.entries())
      .filter(([, isHub]) => isHub)
      .map(([id]) => id)
  };
}

/**
 * Generates a concise human-readable suggested activity title from top TF-IDF terms.
 */
export function inferActivityName(clusterTabs) {
  if (!clusterTabs || clusterTabs.length === 0) return 'Untitled Activity';
  const freq = new Map();
  for (const t of clusterTabs) {
    const { pathTokens } = parseTabUrl(t.url);
    const tokens = new Set([...tokenizeText(t.title || ''), ...pathTokens]);
    for (const tok of tokens) {
      freq.set(tok, (freq.get(tok) || 0) + 1);
    }
  }
  const ranked = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 3)
    .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));

  if (ranked.length > 0) {
    return ranked.join(' · ');
  }
  const firstDomain = parseTabUrl(clusterTabs[0].url).registeredDomain;
  return firstDomain ? `${firstDomain} Activity` : 'Untitled Activity';
}
