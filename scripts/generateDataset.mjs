/**
 * Generates a realistic multi-day, interleaved synthetic browsing dataset
 * covering difficult cases for Ghost Tab algorithm validation.
 */
import fs from 'node:fs';
import path from 'node:path';

export function buildSyntheticDataset(seed = 42) {
  // Deterministic PRNG (Mulberry32)
  let s = seed >>> 0;
  const rand = () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  const baseTs = Date.UTC(2026, 11, 10, 9, 0, 0); // 2026-12-10 09:00 UTC

  // Tabs include deliberately overlapping domains & similar titles across activities
  const tabs = [
    // Activity A: Python Learning
    {
      id: 't_py_1',
      url: 'https://docs.python.org/3/tutorial/classes.html',
      title: '9. Classes — Python 3.13 Documentation — Getting Started',
      activityId: 'python_learning',
      role: 'core'
    },
    {
      id: 't_py_2',
      url: 'https://realpython.com/python3-object-oriented-programming/',
      title: 'Object-Oriented Programming (OOP) in Python 3',
      activityId: 'python_learning',
      role: 'core'
    },
    {
      id: 't_py_3',
      url: 'https://stackoverflow.com/questions/54867/what-is-super-in-python',
      title: 'Understanding Python super() and inheritance - Stack Overflow',
      activityId: 'python_learning',
      role: 'core'
    },
    {
      id: 't_py_4',
      url: 'https://www.youtube.com/watch?v=Ej_02ICOIgs',
      title: 'Object Oriented Programming with Python - Full Tutorial',
      activityId: 'python_learning',
      role: 'core'
    },

    // Activity B: College Assignment (Operating Systems — Threads & Deadlocks)
    {
      id: 't_os_1',
      url: 'https://canvas.university.edu/courses/cs401/assignments/lab3-threads',
      title: 'Lab 3: POSIX Threads & Mutex Assignment — CS401',
      activityId: 'os_assignment',
      role: 'core'
    },
    {
      id: 't_os_2',
      url: 'https://en.wikipedia.org/wiki/Deadlock',
      title: 'Deadlock - Synchronization & Mutual Exclusion - Wikipedia',
      activityId: 'os_assignment',
      role: 'core'
    },
    {
      id: 't_os_3',
      url: 'https://stackoverflow.com/questions/14888027/mutex-lock-threads-c',
      title: 'POSIX pthread mutex lock synchronization in C - Stack Overflow',
      activityId: 'os_assignment',
      role: 'core'
    },
    {
      id: 't_os_4',
      url: 'https://docs.google.com/document/d/os-lab3-report/edit',
      title: 'CS401 Lab 3 Deadlock Report Draft - Google Docs',
      activityId: 'os_assignment',
      role: 'core'
    },
    {
      id: 't_os_5',
      url: 'https://github.com/student-dev/cs401-pthreads-lab',
      title: 'README.md - student-dev/cs401-pthreads-lab: Getting Started',
      activityId: 'os_assignment',
      role: 'core'
    },

    // Activity C: Machine Learning Research Project
    {
      id: 't_ml_1',
      url: 'https://arxiv.org/abs/2401.12345',
      title: 'Gradient Boosted Calibration for Tabular Regression - arXiv',
      activityId: 'ml_research',
      role: 'core'
    },
    {
      id: 't_ml_2',
      url: 'https://scikit-learn.org/stable/modules/linear_model.html',
      title: '1.1. Linear Models — scikit-learn Documentation — Getting Started',
      activityId: 'ml_research',
      role: 'core'
    },
    {
      id: 't_ml_3',
      url: 'https://github.com/ml-lab/tabular-calibration-benchmark',
      title: 'README.md - ml-lab/tabular-calibration-benchmark: Getting Started',
      activityId: 'ml_research',
      role: 'core'
    },
    {
      id: 't_ml_4',
      url: 'https://www.youtube.com/watch?v=ml_calib_lecture',
      title: 'Linear Regression & Model Calibration - Full Lecture Tutorial',
      activityId: 'ml_research',
      role: 'core'
    },

    // Activity D: Job Applications
    {
      id: 't_job_1',
      url: 'https://www.linkedin.com/jobs/view/software-engineer-backend-9912',
      title: 'Backend Software Engineer Role - LinkedIn Jobs',
      activityId: 'job_apps',
      role: 'core'
    },
    {
      id: 't_job_2',
      url: 'https://boards.greenhouse.io/acmecloud/jobs/44210',
      title: 'Application for Backend Engineer at AcmeCloud',
      activityId: 'job_apps',
      role: 'core'
    },
    {
      id: 't_job_3',
      url: 'https://docs.google.com/document/d/resume-2026-swe/edit',
      title: 'Software Engineer Resume 2026 Draft - Google Docs',
      activityId: 'job_apps',
      role: 'core'
    },

    // Difficult Noise / Hub / Transient / Orphan tabs (Ground truth: null = unassigned)
    {
      id: 't_hub_gmail',
      url: 'https://mail.google.com/mail/u/0/#inbox',
      title: 'Inbox (14) - user@gmail.com - Gmail',
      activityId: null,
      role: 'hub'
    },
    {
      id: 't_hub_search',
      url: 'https://www.google.com/search?q=quick+syntax',
      title: 'quick syntax - Google Search',
      activityId: null,
      role: 'hub'
    },
    {
      id: 't_noise_weather',
      url: 'https://weather.com/weather/today',
      title: 'Local Weather Forecast and Conditions',
      activityId: null,
      role: 'orphan'
    },
    {
      id: 't_noise_news',
      url: 'https://news.ycombinator.com/item?id=999999',
      title: 'Show HN: Weekend retro synth experiment',
      activityId: null,
      role: 'orphan'
    },
    {
      id: 't_noise_transient',
      url: 'https://bit.ly/redirect-check-01',
      title: 'Redirecting...',
      activityId: null,
      role: 'transient'
    }
  ];

  const events = [];
  const openedAt = new Map();
  let t = baseTs;

  const openAndVisit = (tabId, dwellMs, openerTabId = null) => {
    if (!openedAt.has(tabId)) {
      openedAt.set(tabId, t);
      events.push({ type: 'created', tabId, timestamp: t, openerTabId, dwellMs });
      t += 800;
    }
    events.push({ type: 'activated', tabId, timestamp: t, dwellMs });
    t += dwellMs;
  };

  const runEpisode = (tabIds, steps, baseDwell = 35000) => {
    let prev = null;
    for (let k = 0; k < steps; k++) {
      // Bias toward returning to earlier tab in the same episode (return loops A->B->A)
      let next;
      if (k >= 2 && rand() < 0.45) {
        next = tabIds[0];
      } else {
        const candidates = tabIds.filter((id) => id !== prev);
        next = pick(candidates);
      }
      const dwell = Math.round(baseDwell * (0.6 + rand() * 0.9));
      openAndVisit(next, dwell, prev && rand() < 0.25 ? prev : null);
      prev = next;
    }
  };

  // --- SESSION 1: Day 1 Morning (09:00 UTC) - Interleaved A, B, Hubs, Noise ---
  runEpisode(['t_py_1', 't_py_2', 't_py_3'], 7, 42000);
  // Interruptive Gmail check
  openAndVisit('t_hub_gmail', 18000);
  // Switch to OS Assignment
  runEpisode(['t_os_1', 't_os_2', 't_os_3', 't_os_5'], 9, 45000);
  // Transient redirect pass-through into orphan weather check
  openAndVisit('t_noise_transient', 1200);
  openAndVisit('t_noise_weather', 22000);
  // Back to Python Learning + YouTube
  runEpisode(['t_py_1', 't_py_4', 't_py_2', 't_py_3'], 7, 48000);
  // Google Search hub bridging to ML Research
  openAndVisit('t_hub_search', 9000);
  runEpisode(['t_ml_1', 't_ml_2', 't_ml_3'], 8, 50000);
  // Interruptive Gmail check before Job Apps
  openAndVisit('t_hub_gmail', 14000);
  runEpisode(['t_job_1', 't_job_2', 't_job_3'], 6, 40000);

  // --- LONG GAP 1: +6 hours (Day 1 Afternoon 15:30 UTC) ---
  t += 6 * 60 * 60 * 1000;
  runEpisode(['t_os_1', 't_os_4', 't_os_3', 't_os_5'], 8, 45000);
  openAndVisit('t_hub_gmail', 15000);
  // Orphan news tab opened once and never revisited
  openAndVisit('t_noise_news', 19000);
  runEpisode(['t_ml_1', 't_ml_2', 't_ml_4', 't_ml_3'], 8, 52000);

  // --- LONG GAP 2: +44 hours (Day 3 Resumption) ---
  t += 44 * 60 * 60 * 1000;
  // User resumes Python Learning + ML Research + Job Apps in interleaved manner
  runEpisode(['t_py_1', 't_py_2', 't_py_4'], 6, 38000);
  openAndVisit('t_hub_search', 7000);
  runEpisode(['t_job_2', 't_job_3', 't_job_1'], 6, 36000);
  openAndVisit('t_hub_gmail', 12000);
  runEpisode(['t_ml_2', 't_ml_3', 't_ml_4', 't_ml_1'], 7, 46000);

  // Annotate tab timestamps from simulation
  const enrichedTabs = tabs.map((tab) => {
    const tabEvents = events.filter((e) => e.tabId === tab.id);
    const createdAt = tabEvents[0]?.timestamp ?? baseTs;
    const lastActiveAt = tabEvents[tabEvents.length - 1]?.timestamp ?? baseTs;
    const openerEv = tabEvents.find((e) => e.type === 'created' && e.openerTabId);
    return {
      ...tab,
      createdAt,
      lastActiveAt,
      openerTabId: openerEv?.openerTabId ?? null
    };
  });

  return {
    metadata: {
      name: 'ghost-tab-synthetic-v1',
      seed,
      generatedAt: '2026-12-12',
      totalTabs: enrichedTabs.length,
      totalEvents: events.length,
      activities: ['python_learning', 'os_assignment', 'ml_research', 'job_apps'],
      difficultCases: [
        'cross-activity shared domains (github.com, youtube.com, stackoverflow.com, docs.google.com)',
        'similar titles across different activities (Getting Started, README.md, Lecture Tutorial)',
        'interruptive hub tabs (mail.google.com, www.google.com)',
        'transient redirect tab (<2s dwell)',
        'never-revisited orphan tabs (weather, HN)',
        '6-hour and 44-hour multi-session gaps with resumption'
      ]
    },
    tabs: enrichedTabs,
    events
  };
}

/**
 * Generates a sparse cold-start + same-domain trap dataset where users open
 * tabs with very few switches (testing V2 behaviour-only vs V3 hybrid).
 */
export function buildSparseColdstartDataset(seed = 101) {
  const baseTs = Date.UTC(2026, 11, 11, 14, 0, 0);
  const tabs = [
    // Activity 1: Rust Async Runtime (sparse switches, different domains)
    { id: 's_rust_1', url: 'https://tokio.rs/tokio/tutorial/spawning', title: 'Spawning | Tokio - An asynchronous Rust runtime', activityId: 'rust_async', openerTabId: null },
    { id: 's_rust_2', url: 'https://docs.rs/tokio/latest/tokio/sync/mpsc/index.html', title: 'tokio::sync::mpsc - Rust asynchronous channel', activityId: 'rust_async', openerTabId: 's_rust_1' },
    { id: 's_rust_3', url: 'https://github.com/tokio-rs/tokio/discussions/4122', title: 'Best practices for async mpsc channels in Tokio', activityId: 'rust_async', openerTabId: null },

    // Activity 2: React Vite Extension Build (same github.com domain, different topic, sparse switches)
    { id: 's_vite_1', url: 'https://vite.dev/guide/build.html', title: 'Building for Production | Vite', activityId: 'vite_ext', openerTabId: null },
    { id: 's_vite_2', url: 'https://github.com/vitejs/vite/issues/14221', title: 'Rollup multi-entry production build chunk paths in Vite', activityId: 'vite_ext', openerTabId: 's_vite_1' },
    { id: 's_vite_3', url: 'https://developer.chrome.com/docs/extensions/reference/api/sidePanel', title: 'chrome.sidePanel extension API reference', activityId: 'vite_ext', openerTabId: null },

    // Activity 3: Apartment Hunting (same docs.google.com trap, local search)
    { id: 's_apt_1', url: 'https://www.zillow.com/apartments/seattle-wa/2br', title: 'Seattle WA 2 Bedroom Apartments for Rent', activityId: 'apartment_hunt', openerTabId: null },
    { id: 's_apt_2', url: 'https://docs.google.com/spreadsheets/d/seattle-apartments-budget', title: 'Seattle 2BR Apartments Rent Comparison Sheet', activityId: 'apartment_hunt', openerTabId: null },
    { id: 's_apt_3', url: 'https://www.walkscore.com/WA/Seattle', title: 'Seattle Apartments Neighborhood Walk Score', activityId: 'apartment_hunt', openerTabId: 's_apt_1' },

    // Noise / Opaque / Hub tabs
    { id: 's_hub_mail', url: 'https://mail.google.com/mail/u/0/#inbox', title: 'Inbox - Gmail', activityId: null, openerTabId: null },
    { id: 's_orphan_1', url: 'https://en.wikipedia.org/wiki/Coffee', title: 'Coffee - Wikipedia', activityId: null, openerTabId: null }
  ];

  // Very sparse events: user only visits each tab 1-2 times in interleaved order
  const seq = [
    ['s_rust_1', 25000],
    ['s_rust_2', 30000],
    ['s_hub_mail', 15000],
    ['s_vite_1', 22000],
    ['s_vite_2', 26000],
    ['s_apt_1', 28000],
    ['s_apt_3', 21000],
    ['s_orphan_1', 14000],
    // 25 min later, brief second touch on a couple tabs
    ['s_rust_3', 29000],
    ['s_rust_1', 18000],
    ['s_vite_3', 24000],
    ['s_vite_1', 16000],
    ['s_apt_2', 35000],
    ['s_apt_1', 17000]
  ];

  let t = baseTs;
  const events = [];
  const seen = new Set();
  for (let idx = 0; idx < seq.length; idx++) {
    const [tabId, dwellMs] = seq[idx];
    if (idx === 8) t += 25 * 60 * 1000;
    const tab = tabs.find((x) => x.id === tabId);
    if (!seen.has(tabId)) {
      seen.add(tabId);
      events.push({ type: 'created', tabId, timestamp: t, openerTabId: tab.openerTabId, dwellMs });
      t += 500;
    }
    events.push({ type: 'activated', tabId, timestamp: t, dwellMs });
    t += dwellMs;
  }

  const enrichedTabs = tabs.map((tab) => {
    const evs = events.filter((e) => e.tabId === tab.id);
    return {
      ...tab,
      createdAt: evs[0]?.timestamp ?? baseTs,
      lastActiveAt: evs[evs.length - 1]?.timestamp ?? baseTs
    };
  });

  return {
    metadata: {
      name: 'ghost-tab-sparse-coldstart-v1',
      seed,
      totalTabs: enrichedTabs.length,
      totalEvents: events.length,
      activities: ['rust_async', 'vite_ext', 'apartment_hunt']
    },
    tabs: enrichedTabs,
    events
  };
}

// Execute directly when run as CLI script
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('generateDataset.mjs')) {
  const dataset = buildSyntheticDataset(42);
  const outDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'synthetic_dataset.json');
  fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2));
  console.log(`Generated synthetic dataset: ${outPath} (${dataset.tabs.length} tabs, ${dataset.events.length} events)`);
}
