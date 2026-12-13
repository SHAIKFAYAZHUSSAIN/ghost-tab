# Ghost Tab

> *"Hi, I'm Fayaz, I create, break, learn, and create again."*

> **"Ghost Tab remembers what you were doing, not just what you had open."**

- **Live Website & Interactive Preview:** [https://getghosttab.vercel.app](https://getghosttab.vercel.app)
- **Download Extension (.zip):** [https://getghosttab.vercel.app/ghost-tab-extension.zip](https://getghosttab.vercel.app/ghost-tab-extension.zip) (or [`releases/ghost-tab-extension.zip`](releases/ghost-tab-extension.zip))
- **30-Second Product Demo Video:** [`media/ghost_tab_demo_30s.mp4`](media/ghost_tab_demo_30s.mp4)

---

## Why Ghost Tab? (The Problem It Solves)

Most people keep 20–40+ browser tabs open across multiple unfinished tasks in the same Chrome window—studying Python, researching an assignment, reading ML papers, and applying to jobs all at once. When you switch tasks or return hours/days later:

- You forget **why** you opened a tab.
- Tabs from different projects get mixed together.
- Manual tab folders take too much effort to maintain mid-work.
- Normal session managers only save raw URLs—not **where you left off** or **what to do next**.

**Ghost Tab** is a **100% local-first Google Chrome extension (Manifest V3)** that observes tab-switching behaviour, timing, and page titles locally on your computer to group related tabs into activities, remember your progress and next action, and let you resume work in one click without duplicating open tabs.

---

## Key Features

- **Automatic Activity Detection (Ghost Graph):** Detects interleaved activities inside a single window without forcing you to manually organize every tab, and filters out distracting hubs (like Gmail/Search) and one-off orphan tabs.
- **Confidence & Human-in-the-Loop Control:** Uncertain groups appear as **Suggested Activities** with a confidence badge—accept, dismiss, move, merge, or split tabs anytime. Your corrections teach Ghost Tab locally.
- **Activity Memory:** Save your own **Purpose**, **Progress**, **Notes**, and **Next Action** for any activity (Ghost Tab never fabricates fake progress).
- **One-Click Resume Activity:** Reuses matching tabs that are already open, restores only missing tabs, focuses your last active tab, and avoids creating duplicate tabs.
- **Privacy by Design:** Zero external AI APIs, zero cloud servers, zero analytics, zero page-content scraping, and zero `history` permission.

---

## How to Install Ghost Tab in Google Chrome

### Option A — Manual Install from `.zip` (Easiest — No Node.js or Git Required)

1. Download **`ghost-tab-extension.zip`** from [https://getghosttab.vercel.app/ghost-tab-extension.zip](https://getghosttab.vercel.app/ghost-tab-extension.zip) (or grab [`releases/ghost-tab-extension.zip`](releases/ghost-tab-extension.zip) from this repository).
2. Extract (unzip) it into a permanent folder on your computer (for example, `Documents/ghost-tab-extension`). **Do not delete this folder after loading**, as Chrome reads the extension files from it.
3. Open Google Chrome and go to `chrome://extensions`.
4. Enable **Developer mode** (toggle in the top-right corner).
5. Click **Load unpacked** (top-left toolbar).
6. Select the extracted folder (the one containing `manifest.json`).
7. Pin and click the **Ghost Tab** icon (`G`) in Chrome's toolbar to open the **Side Panel**.

### Option B — Quick Start from Source (For Developers)

1. **Clone and build the extension** (requires [Node.js](https://nodejs.org/)):

   ```bash
   git clone https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab.git
   cd ghost-tab
   npm install
   npm run build
   ```

   *(To rebuild the downloadable `.zip` package too, run `npm run build:zip`.)*

2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select the generated `dist/` folder.
3. Click the **Ghost Tab** icon (`G`) in Chrome's toolbar to open the **Side Panel**.

---

## How to Use Ghost Tab

1. **Browse Normally:** Open and switch between tabs across your tasks. Ghost Tab stays in **Observing** mode locally.
2. **Review Suggestions:** Open the Ghost Tab Side Panel to see **Suggested Activities**. Click **Accept Group** to save an activity, or **Not Related** to dismiss it.
3. **Save Your Context:** Open any activity and fill in **Purpose**, **Progress**, **Next Action**, and **Notes**, then click **Save Memory**.
4. **Pause & Resume Later:** Pause an activity when stepping away. When you return, click **Resume Activity**—Ghost Tab reuses already-open tabs, reopens closed ones, and brings your saved notes right back.
5. **Organize Anytime:** Move unassigned tabs into an activity, separate wrongly grouped tabs, merge two activities, or create a manual activity with **Create Activity**.
6. **Manage Privacy in Settings:** Pause/resume observation with one click, add **Excluded Websites** (which immediately purges matching stored data), or wipe all local data anytime.

---

## Privacy & Permissions Explained

Ghost Tab runs **100% offline/locally** in your browser. It requests only the minimum Manifest V3 permissions required:

| Permission | Why It Is Needed | What It Does **Not** Do |
| :--- | :--- | :--- |
| `tabs` | Read open tab titles/URLs on tab events; reuse or restore tabs on Resume | Does not scrape webpage text, forms, or passwords |
| `storage` | Persist settings (`paused`, `excludedDomains`, `theme`) locally | Does not sync or transmit data to any server |
| `sidePanel` | Display the Ghost Tab interface in Chrome's Side Panel | — |
| `alarms` | Run periodic local pruning (`2,500`-event cap) and suggestion refresh | — |

- **No `history` permission**, **no `<all_urls>` host permissions**, and **no content scripts**.
- Sensitive URL query parameters (`token`, `access_token`, `auth`, `code`, `key`, `secret`, `password`, `session`, `jwt`, etc.) are stripped automatically before local storage.

---

## How the Ghost Graph Algorithm Works

Instead of grouping solely by domain (which wrongly merges two unrelated GitHub repos or YouTube videos), Ghost Tab computes pairwise tab similarity:

$$S(i,j) = 0.50\,B(i,j) + 0.20\,T(i,j) + 0.30\,M(i,j)$$

- **Behavioural $B(i,j)$:** Tab switches, return loops ($A \to B \to A$), sliding co-visit windows, and opener links, with `<2.5s` transient pass-through filtering and non-utility bridge-hub dampening.
- **Temporal $T(i,j)$:** Visit proximity decay plus cross-session co-revisitation overlap (links tasks resumed hours or days apart).
- **Semantic $M(i,j)$:** Local TF-IDF + character trigram similarity on page titles and sanitized URL path tokens.
- **Clustering:** Thresholded weighted graph + Louvain community detection (`graphology-communities-louvain`) + cohesion gating + user `cannotLink`/`mustLink` feedback constraints.

### Verified Benchmark Summary ([`ALGORITHM_EVALUATION.md`](ALGORITHM_EVALUATION.md))

| Scenario & Method | Precision | Recall | F1 | ARI | Incorrect Grouping | Noise Absorbed |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dense Multi-Day · V1 Time + Domain | 0.2083 | 1.0000 | 0.3448 | 0.0000 | 0.8810 | 1.0000 |
| Dense Multi-Day · V2 Behaviour Graph | 1.0000 | 1.0000 | 1.0000 | 1.0000 | 0.4186 | 0.8000 |
| **Dense Multi-Day · V3 Hybrid Ghost Graph** | **1.0000** | **1.0000** | **1.0000** | **1.0000** | **0.0000** | **0.0000** |
| Sparse Cold-Start · V2 Behaviour Graph | 0.4167 | 0.5556 | 0.4762 | 0.2667 | 0.6154 | 0.5000 |
| **Sparse Cold-Start · V3 Hybrid Ghost Graph** | **1.0000** | **0.7778** | **0.8750** | **0.8400** | **0.0000** | **0.0000** |

---

## Development, Testing & Packaging Commands

```bash
# Build the Chrome Extension into dist/
npm run build

# Build and package releases/ghost-tab-extension.zip
npm run build:zip

# Build the Vercel web showcase into dist-web/ (includes .zip & demo video)
npm run build:web

# Run V1 vs V2 vs V3 algorithm benchmarks on synthetic datasets
npm run benchmark

# Run Vitest unit, privacy, restart, resume, and 500-event stress tests
npm test

# Run Playwright real Chrome E2E test against dist/
npm run test:e2e
```

---

## Creator & Contact

**Shaik Fayaz Hussain**  
Email: [sfayazh15@gmail.com](mailto:sfayazh15@gmail.com)  
GitHub Repository: [https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab](https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab)
