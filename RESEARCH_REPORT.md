# Ghost Tab — Research Report & Technical Decision Record

**Access Date:** 2026-12-12  
**Project:** Ghost Tab (`ghost-tab/`) — Intelligent Browser Activity Memory & Resumption Chrome Extension (Manifest V3)

---

## 1. Problem Definition

Knowledge workers, students, and developers routinely keep 15–50+ browser tabs open inside a single Chrome window while working across multiple interleaved activities (e.g., a college assignment, learning Python, a research project, and job applications).

Empirical HCI research demonstrates that digital work is heavily fragmented: workers switch rapidly between "working spheres," over half of their work spheres are interrupted (Mark, Gonzalez, & Harris, CHI 2005), and while people compensate for interruptions by working faster, they suffer significantly higher stress, frustration, and perceived workload (Mark, Gudith, & Klocke, CHI 2008).

In the browser, this produces **"tab amnesia"**:
1. Users forget *why* they opened specific tabs.
2. Tabs from distinct activities are visually interleaved in a flat linear tab strip.
3. Unfinished activities linger open for days, consuming memory and attention.
4. Returning to Chrome after hours or days requires reconstructing mental context from URLs and titles alone.
5. Manual tab grouping fails because users rarely stop mid-flow to curate folders.

**Core Product Statement:**  
*"Ghost Tab remembers what you were doing, not just what you had open."*

---

## 2. Existing Product Analysis

| Product | Primary Mechanism | Behavioural Signals | Preserves Task Context (Purpose / Progress / Next Action) | Activity Resumption | Key Limitations & Differentiation Opportunity |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OneTab** | One-click list flattening of all open tabs into URL dumps + optional folders | None | No | Bulk restore of flat lists (risk of recreating clutter; high tab-amnesia risk if local storage clears) | Good for RAM triage, weak for preserving *why* tabs were open or resuming structured multi-tab work. |
| **Session Buddy** | Local window/tab snapshots, crash recovery, search over historical sessions | None (snapshot-based) | No (only snapshot/collection titles) | Restores entire windows or selected snapshots | Archival rather than activity-aware; large databases can accumulate clutter without task semantics. |
| **Workona** | Cloud-synced Project "Spaces" with tab unloading/swapping, docs, notes | Manual space assignment | Partial (notes/docs inside manual Spaces) | Excellent *if* user manually maintains Spaces | Requires manual organization, account/cloud storage, and paid tier limits on free Spaces. |
| **Tabs.do** (CMU UIST '21) | Task-centric Chrome extension with local TensorFlow.js clustering suggestions & hibernation | Yes (behavioural + semantic ML features) | Partial (task bundles, scheduling/Someday-Maybe) | Task-bundle suspend & relaunch | Academic prototype without a widely distributed public MV3 release; heavier TF.js runtime. |
| **Tab Intent** | Prompts user ("What are you here to do?") on new tab; tracks drift locally | Minimal (drift check) | Per-tab micro-intent | Not designed for multi-tab activity resumption | High manual prompt friction on every tab; single-tab scoped rather than multi-tab activity graph. |
| **Tab Session Manager** (`sienori/Tab-Session-Manager`) | Automatic & manual window/tab session backup (MV3, MPL-2.0) | None | No | Window/session restore | Purely session snapshot backup; does not detect interleaved activities within a single window. |

### Verified Differentiation for Ghost Tab
Ghost Tab does not claim to invent tab saving or grouping. Its realistic differentiation combines three elements rarely unified in a local-first MV3 extension:
1. **Zero-scraping behavioural + temporal + semantic graph clustering** inside a single window (detecting interleaved activities from how the user switches, opens, and revisits tabs).
2. **Uncertainty-aware suggestions + human-in-the-loop correction** (never silently forcing dubious merges; learning affinity/split constraints locally from corrections).
3. **Structured Activity Memory & Smart Resumption** (explicit user-editable *purpose*, *notes*, *progress*, and *next action*, plus deduplicated tab reuse/restoration on resume).

---

## 3. Relevant Academic Research

1. **Hisatomi, M., & Tajima, K. (2025). *Graph-Structure-Based Grouping of Web Browser Tabs into Tasks.* ACM UIST Adjunct 2025 (Kyoto University).**  
   - **Verified findings:** Constructs a directed graph from tab-switching history without logging sensitive URLs or requiring manual training labels, filters out transient tabs and interruptive hubs (e.g., email/calendar), and applies **Directed Louvain** community detection. Evaluated on human participant logs using **Expected number of clicks**, **Purity**, and **Adjusted Rand Index (ARI)**, achieving comparable or superior grouping quality to modified ML baselines (like *Tabs.do*) without supervised labels.
   - **Implication for Ghost Tab:** Directly validates graph-based community detection over tab-transition edges plus **hub/transient filtering** (preventing high-degree utility tabs like Google Search, Gmail, or New Tab from merging unrelated activities).

2. **Chang, J. C., Kim, Y., Miller, V., Liu, M. X., Myers, B. A., & Kittur, A. (2021). *Tabs.do: Task-Centric Browser Tab Management.* ACM UIST '21, DOI: `10.1145/3472749.3474777`.**  
   - **Verified findings:** Field deployment showed that shifting from flat document strips to task-centric bundles with lightweight ML suggestions and suspend/relaunch workflows reduced tab clutter and improved context switching.
   - **Implication for Ghost Tab:** Validates mixed-initiative suggestions (propose bundles rather than imposing rigid automation) and one-click suspend/resume.

3. **Hu, E., Sumpter, J., Yoshida, T., Sousa, M., & Minamizawa, K. (2026). *ITO: Real-time Browser Tab Orchestration Through Intent Detection.* arXiv:2608.09107 (ACM UIST 2026).**  
   - **Verified findings:** Models moment-to-moment focus ("Flows") using unfolding paths, temporal proximity, and semantic signals to dynamically group, hibernate, and awaken tab collections.
   - **Implication for Ghost Tab:** Reinforces combining temporal proximity + navigation paths + lightweight semantic cues for real-time orchestration, while keeping Ghost Tab strictly local (no external LLM calls).

4. **Mark, G., Gudith, D., & Klocke, U. (2008). *The Cost of Interrupted Work: More Speed and Stress.* ACM CHI 2008; and Mark, G., Gonzalez, V., & Harris, J. (2005). *No Task Left Behind? Examining the Nature of Fragmented Work.* ACM CHI 2005.**  
   - **Verified findings:** Work is heavily fragmented across short attention episodes; interruptions impose severe cognitive/stress costs during task resumption.
   - **Implication for Ghost Tab:** Justifies capturing explicit *Purpose*, *Progress*, and *Next Action* cues to minimize resumption lag and cognitive load.

5. **Guha, N. (2017). *Semantic Identification of Web Browsing Sessions.* arXiv:1704.03138.**  
   - **Verified findings:** Demonstrates that semantic signals across visited pages capture underlying task continuity even across domain boundaries.
   - **Implication for Ghost Tab:** Supports lightweight lexical/token similarity on titles and URL path tokens (not domain alone) to connect cross-domain research tabs (e.g., arXiv + GitHub + YouTube tutorial).

6. **Dragunov, A. N., Dietterich, T. G., Johnsrude, K., McLaughlin, M., Li, L., & Herlocker, J. L. (2005). *TaskTracer: A Desktop Environment to Support Multi-tasking Knowledge Workers.* IUI 2005.**  
   - **Verified findings:** Early empirical foundation showing task-centered activity tracking across windows/documents aids resumption when transitions are captured automatically and users can correct task boundaries.

---

## 4. GitHub Repository Comparison & Evaluation

Repositories were evaluated from search results and public repository metadata accessed on 2026-12-12. Where a repository lacks a clear permissive license or automated tests, it is marked **Not reusable directly (inspiration only)**.

| Repository | Purpose | Language | Update / Status | Tests | Key Dependencies | Open Issues / Notes | Docs Quality | License | Security & Privacy | MV3 Compat | Reusable? | Suitability (1–10) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [graphology/graphology](https://github.com/graphology/graphology) + `graphology-communities-louvain` | Graph data structure + Louvain community detection | JS/TS | Mature (`2.0.2` on npm, active monorepo) | Comprehensive unit tests in monorepo | Minimal / zero heavy runtime deps | Stable; undirected modularity default (needs edge symmetrization + resolution tuning) | High | **MIT** | Pure local computation, zero network | Yes (pure ESM) | **Yes (npm dependency)** | **9/10** |
| [jakearchibald/idb](https://github.com/jakearchibald/idb) | Tiny Promise wrapper over IndexedDB | TypeScript/JS | Mature, actively maintained | Unit/browser test suite | Zero runtime dependencies (~1.2 kB brotli) | Very low maintenance risk | High | **ISC** | Local browser storage only | Yes (MV3 SW safe) | **Yes (npm dependency)** | **9.5/10** |
| [lawand-dot-io/tree-of-tabs](https://github.com/lawand-dot-io/tree-of-tabs) | Side-panel vertical tree tab manager | Vanilla JS (ESM) | Active (2026) | Unit tests (`node --test` / `test/tree.test.js`) + Playwright E2E (`e2e/run.js`) | Zero runtime deps; Playwright dev dep | Niche (~4 stars); tree model rather than graph clustering | Good | **MIT** (icons Apache-2.0) | Local-only | Yes | Inspiration for Playwright MV3 E2E & Side Panel UX | **7.5/10** |
| [Jonghakseo/chrome-extension-boilerplate-react-vite](https://github.com/Jonghakseo/chrome-extension-boilerplate-react-vite) | MV3 React + Vite + Side Panel boilerplate | TypeScript / React | Actively maintained | WebdriverIO E2E (`e2e`) | Vite, React, Turborepo, pnpm | Heavy monorepo structure for a single focused MVP | High | **MIT** | Local build tooling | Yes | Pattern inspiration only (prefer lean single-package Vite build) | **7/10** |
| [sienori/Tab-Session-Manager](https://github.com/sienori/Tab-Session-Manager) | Automatic/manual browser session backup & restore | JavaScript | Active (`v7.4.0`) | Primarily manual / issue-driven testing | WebExtension polyfill, React/Redux legacy parts | ~2.5k stars; large legacy codebase, snapshot-only (no task inference) | Moderate | **MPL-2.0** | Local + optional cloud sync | Yes (`>=7.0.0`) | No (MPL-2.0 + heavy; inspiration for tab restore deduplication) | **5.5/10** |
| [nitzanpap/auto-tab-groups](https://github.com/nitzanpap/auto-tab-groups) | Auto-group tabs by domain/rules + optional WebLLM | TypeScript | Active (~64 stars) | TDD unit test workflow | TypeScript, browser APIs, optional WebLLM | Domain/rule-centric; ping-pong loop edge cases noted in issues | Good | **GPL-3.0** | Local; optional WebLLM heavy | Yes | **No** (GPL-3.0 copyleft; inspiration for anti-ping-pong stability) | **5/10** |
| [onlyless/tab_tidy](https://github.com/onlyless/tab_tidy) | Zero-build MV3 tab search & dedup | JavaScript | Personal repo | None visible | None | No explicit OSI license file detected | Moderate | **Unspecified** | Local-only | Yes | **No** (missing clear license) | **3.5/10** |
| [ivan-unstuck/chrome-tab-groups](https://github.com/ivan-unstuck/chrome-tab-groups) | Auto-organize tabs via domain rules & OpenAI/Claude | JavaScript | Personal repo | None visible | External OpenAI/Claude APIs | Sends tab titles/URLs to cloud AI; license unclear | Basic | **Unspecified** | **Fails privacy reqs** (external APIs) | Yes | **No** (privacy & license) | **2/10** |
| [Amossse/chrome-tab-group-restore](https://github.com/Amossse/chrome-tab-group-restore) | New Tab dashboard to save/restore Chrome tab groups | JavaScript | Personal repo | None visible | Standard MV3 APIs | License unclear; New Tab override instead of Side Panel | Basic | **Unspecified** | Local-only | Yes | **No** (missing clear license) | **3/10** |

**Licensing Decision:** Because `auto-tab-groups` is GPL-3.0, `Tab-Session-Manager` is MPL-2.0, and `tab_tidy` / `chrome-tab-groups` / `chrome-tab-group-restore` lack clear permissive licenses, **no code will be copied from any third-party extension repository**. Ghost Tab will be implemented cleanly from scratch using permissive MIT/ISC/Apache-2.0 npm libraries, documented in `THIRD_PARTY_NOTICES`.

---

## 5. Free Libraries and Tools Selected

| Component | Package / Tool | License | Role in Ghost Tab | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| UI Framework | `react`, `react-dom` | MIT | Side Panel dashboard, Activity Details, Memory Editor, Settings | Requested stack; fast, modular component architecture |
| Build Tool | `vite`, `@vitejs/plugin-react`, `vite-plugin-static-copy` | MIT | Multi-entry MV3 build (`sidepanel.html` + `serviceWorker.js` + static `manifest.json`/icons) | Avoids CRXJS MV3 beta churn; deterministic `dist/` output |
| Local Storage | `idb` (~1.2 kB brotli) | ISC | IndexedDB schema for events, tab metadata, graph state, activities, corrections | Tiny footprint, zero startup overhead in MV3 service worker |
| Graph Clustering | `graphology`, `graphology-communities-louvain` | MIT | Candidate Louvain community detection for Ghost Graph V2/V3 | Mature, zero-network JS modularity optimizer; benchmarked against custom clustering |
| Icons | `lucide-react` | ISC | Clean minimalist UI icons | Tree-shakable, consistent stroke iconography |
| Unit & Algo Testing | `vitest` | MIT | Synthetic dataset benchmark + unit/integration tests | Fast ESM test runner in Node |
| Browser E2E Testing | `playwright` | Apache-2.0 | Automated Chromium testing of loaded MV3 `dist/` extension | Verifies service worker persistence, real `chrome.tabs` events, and Side Panel UI |

---

## 6. Algorithm Comparison Plan (Ghost Graph)

We avoid treating same-domain tabs as proof of the same activity (e.g., two separate YouTube tutorials or two GitHub repos for different projects). Each tab node $i$ maintains normalized behavioural, temporal, and semantic features:

- **V1 — Time & Domain Baseline:** Groups tabs if they share the same eTLD+1 domain or were opened/visited within a short contiguous time window ($\Delta t \le 120\,\text{s}$).
- **V2 — Behaviour-Graph Grouping:** Constructs a weighted graph from direct tab-switch transitions $A \to B$, return-trip motifs ($A \to B \to A$), and sliding co-visit windows, applies hub/transient down-weighting (inspired by Hisatomi & Tajima, 2025), and clusters via Louvain modularity.
- **V3 — Hybrid Ghost Graph ($S(i,j) = w_B B(i,j) + w_T T(i,j) + w_M M(i,j)$):**
  - $B(i,j) \in [0,1]$: normalized bidirectional transition intensity + return-loop reinforcement + co-occurrence in sliding interaction windows, penalized for high-degree utility/hub tabs (search engines, email, chat, new-tab).
  - $T(i,j) \in [0,1]$: exponential decay of minimum inter-visit / inter-open gap ($\exp(-\Delta t / \tau)$) combined with session co-revisitation overlap.
  - $M(i,j) \in [0,1]$: lightweight local lexical similarity (TF-IDF / weighted Jaccard over stopword-filtered title + URL path/slug tokens + character trigram cosine fallback; **domain alone is down-weighted** unless paths/titles also align).
  - **User Corrections & Uncertainty:** Explicit `must-link` / `cannot-link` constraints recorded per URL/title signature (`cannot-link` zeroes or strongly penalizes edge weight; `must-link` pins to target activity). Clusters with low internal edge confidence or isolated weak tabs remain **Unassigned** or are surfaced as **Suggested Activities** with an explicit confidence score rather than forced into permanent groups.

V1, V2, and V3 (plus weight ablations and stability checks) will be quantitatively benchmarked on a realistic synthetic multi-activity dataset before finalizing the production Ghost Graph parameters.

---

## 7. Privacy & Security Considerations

- **Strict Local-First Execution:** Zero external AI APIs, zero analytics, zero telemetry, zero remote endpoints.
- **Minimal MV3 Permissions:**
  - `tabs`: Read tab `id`, `windowId`, `url`, `title`, `active`, `openerTabId`, and `favIconUrl` on browser events, and focus/create tabs on Resume Activity.
  - `storage`: Persist lightweight settings, pause flag, excluded domains, and fast resume state in `chrome.storage.local`.
  - `sidePanel`: Render the Ghost Tab workspace inside Chrome's native Side Panel.
  - `alarms`: Periodic low-overhead maintenance (e.g., pruning old raw events, incremental graph refresh) compatible with MV3 service worker suspension.
  - **Explicitly Omitted:** No `history` permission, no `scripting`, no `<all_urls>` host permissions, no DOM/form/password scraping, no content scripts.
- **User Controls:** Pause/Resume tracking toggle (verified to drop all incoming events), domain exclusion list (e.g., banking/auth/email domains never recorded and purged), delete individual activity, and one-click wipe of all IndexedDB + `chrome.storage.local` data.
- **Sanitization & Robustness:** URLs are sanitized to strip query-string secrets/tokens (keeping safe structural tokens like `q`/`v`/`repo` hashes only if non-sensitive, or stripping sensitive auth params like `token`, `code`, `auth`, `key`, `session`, `password`), and IndexedDB reads validate schema integrity against partial/corrupted records.

---

## 8. Technical Risks & Mitigations

1. **MV3 Service Worker Suspension (~30s idle):** Any state held only in JS variables is lost. *Mitigation:* Persist every event, tab snapshot, and activity state immediately to IndexedDB / `chrome.storage.local` (queued via async mutex/lock so concurrent events don't race), and hydrate on service worker wake-up.
2. **Tab ID Ephemerality Across Browser Restarts:** Chrome assigns new numeric `tabId`s after restart. *Mitigation:* Assign each tracked page/tab a stable logical `nodeKey` (normalized URL + creation/window fingerprint) alongside live `chromeTabId`, reconciling live tabs with stored activity items on startup (`chrome.runtime.onStartup` and `tabs.query`).
3. **Regrouping Churn ("Ping-Pong"):** Re-clustering on every single tab click destabilizes UI cards. *Mitigation:* Hysteresis + assignment inertia (preserve accepted/confirmed memberships; only emit suggestions when confidence exceeds threshold and passes hysteresis margin; debounce graph recomputation).
4. **Hub Tab Contamination:** Switching from Gmail or Google Search to two unrelated tasks can falsely bridge them. *Mitigation:* Hub-degree dampening (high transition entropy across diverse targets reduces bridge weight) and transient-tab filtering (<3s pass-through visits receive minimal transition credit).
5. **Storage Growth:** Unbounded event logs degrade IndexedDB. *Mitigation:* Ring-buffer / rolling retention (e.g., cap raw transition events to recent 2,000 events / 30 days via `alarms`, while keeping aggregated edge weights and user Activity Memory indefinitely until deleted).

---

## 9. Recommended Architecture

```text
Chrome Events (tabs.onCreated/Activated/Updated/Removed, windows.onFocusChanged, runtime.onStartup)
   │
   ▼
[serviceWorker.js] ──► Privacy Gate (paused? excluded domain? internal chrome:// URL?)
   │
   ▼
[tabTracker.js] ─────► Normalized Event + Tab Snapshot ──► [storage.js / IndexedDB + chrome.storage.local]
   │
   ▼ (debounced / alarm / on-demand)
[graphEngine.js] ────► Builds Weighted Ghost Graph (B + T + M - Hub Dampening + User Constraints)
   │                   Runs Community Detection + Confidence Scoring
   ▼
[activityEngine.js] ─► Reconciles Confirmed Activities vs Suggested Groups vs Unassigned Tabs
   │                   Executes Resume Activity (reuse open tabs, restore missing, avoid duplicates)
   ▼ (chrome.runtime messaging + storage reactivity)
[Side Panel React UI] ► Dashboard (Active, Recently Paused, Unassigned, Suggestions)
                        ActivityDetails, MemoryEditor, Settings
```

---

## 10. Final Implementation Decisions

1. **Build Stack:** Single-package **Vite + React + JavaScript (ESM)** with `vite-plugin-static-copy` producing `dist/` directly loadable via `chrome://extensions`.
2. **Persistence:** Dual-layer local persistence — **IndexedDB (`idb`)** for events, tab nodes, graph edges, activities, and user corrections; **`chrome.storage.local`** for fast synchronous-style settings (`paused`, `excludedDomains`, `theme`, `lastActiveTabId`) and UI state triggers.
3. **Graph Engine:** Implement V1, V2, and V3 cleanly as modular functions so our benchmark suite compares them identically, then ship the winning hybrid Ghost Graph engine inside `src/background/graphEngine.js` with `graphology` + `graphology-communities-louvain` (subject to verification in Part 6 benchmark!).
4. **UI/UX:** Chrome Side Panel (`default_path: "src/sidepanel/index.html"`) with clean minimalist design, light & dark themes, explicit confidence badges on suggested groups, inline editable Activity Memory (*purpose*, *notes*, *progress*, *next action*), and one-click **Resume Activity**.

---

## 11. Sources & References (Accessed 2026-12-12)

1. Hisatomi, M., & Tajima, K. (2025). *Graph-Structure-Based Grouping of Web Browser Tabs into Tasks*. ACM UIST Adjunct 2025. Kyoto University Research Repository / DBLP.
2. Chang, J. C., Kim, Y., Miller, V., Liu, M. X., Myers, B. A., & Kittur, A. (2021). *Tabs.do: Task-Centric Browser Tab Management*. ACM UIST '21. https://doi.org/10.1145/3472749.3474777
3. Hu, E., Sumpter, J., Yoshida, T., Sousa, M., & Minamizawa, K. (2026). *ITO: Real-time Browser Tab Orchestration Through Intent Detection*. arXiv:2608.09107. https://arxiv.org/abs/2608.09107
4. Mark, G., Gudith, D., & Klocke, U. (2008). *The Cost of Interrupted Work: More Speed and Stress*. ACM CHI 2008.
5. Mark, G., Gonzalez, V., & Harris, J. (2005). *No Task Left Behind? Examining the Nature of Fragmented Work*. ACM CHI 2005.
6. Guha, N. (2017). *Semantic Identification of Web Browsing Sessions*. arXiv:1704.03138.
7. Graphology & `graphology-communities-louvain`: https://github.com/graphology/graphology
8. Jake Archibald `idb`: https://github.com/jakearchibald/idb
9. `lawand-dot-io/tree-of-tabs`: https://github.com/lawand-dot-io/tree-of-tabs
10. `Jonghakseo/chrome-extension-boilerplate-react-vite`: https://github.com/Jonghakseo/chrome-extension-boilerplate-react-vite
11. `sienori/Tab-Session-Manager`: https://github.com/sienori/Tab-Session-Manager
12. `nitzanpap/auto-tab-groups`: https://github.com/nitzanpap/auto-tab-groups
13. OneTab: https://www.one-tab.com/ | Workona: https://workona.com/ | Chrome Side Panel API: https://developer.chrome.com/docs/extensions/reference/api/sidePanel
