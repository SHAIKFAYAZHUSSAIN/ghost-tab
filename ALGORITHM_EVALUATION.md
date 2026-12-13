# Ghost Tab — Algorithm Comparison & Synthetic Validation Report

**Datasets:** `data/synthetic_dataset.json`
- **Scenario 1 (Dense Multi-Day Interleaved):** 21 tabs, 102 events across 3 sessions spanning 50+ hours (python_learning, os_assignment, ml_research, job_apps)
- **Scenario 2 (Sparse Cold-Start):** 11 tabs, 25 events with minimal switching (rust_async, vite_ext, apartment_hunt)

## 1. Synthetic Dataset Design & Limitations

### Included Difficult Cases
- cross-activity shared domains (github.com, youtube.com, stackoverflow.com, docs.google.com)
- similar titles across different activities (Getting Started, README.md, Lecture Tutorial)
- interruptive hub tabs (mail.google.com, www.google.com)
- transient redirect tab (<2s dwell)
- never-revisited orphan tabs (weather, HN)
- 6-hour and 44-hour multi-session gaps with resumption
- Cold-start sparse switching (1–2 visits per tab across multiple domains + same-domain traps)

### Dataset Limitations
- Transition dwell times and return-loop probabilities are stochastically simulated (seeds `42` and `101`) rather than captured from long-term human participant telemetry.
- Semantic similarity operates solely on page titles and URL path tokens (per Ghost Tab's zero-scraping privacy invariant); tabs with opaque titles (e.g., generic dashboards) and sparse transitions remain intentionally hard and are routed to Unassigned/Suggestions rather than forced.

## 2. Benchmark Results — Scenario 1 (Dense Multi-Day Interleaved)

| Algorithm | Runtime (ms) | Precision | Recall | F1 | ARI | Incorrect Grouping Rate | Unassigned Tab Rate | Noise Contamination | Stability (60%→100%) | Clusters |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| V1: Time + Domain Baseline | 8.34 | 0.2083 | 1 | 0.3448 | 0 | 0.881 | 0 | 1 | 1 | 1 |
| V2: Behaviour Graph + Louvain | 7.56 | 1 | 1 | 1 | 1 | 0.4186 | 0 | 0.8 | 1 | 4 |
| V3a: Hybrid Ghost Graph (0.50B + 0.20T + 0.30M) | 12.64 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0.9615 | 4 |
| V3b: Hybrid Tuned (0.45B + 0.20T + 0.35M) | 10.32 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0.9615 | 4 |

## 3. Benchmark Results — Scenario 2 (Sparse Cold-Start)

| Algorithm | Runtime (ms) | Precision | Recall | F1 | ARI | Incorrect Grouping Rate | Unassigned Tab Rate | Noise Contamination | Stability (60%→100%) | Clusters |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| V1: Time + Domain Baseline | 1.71 | 0.25 | 1 | 0.4 | 0 | 0.8364 | 0 | 1 | 1 | 1 |
| V2: Behaviour Graph + Louvain | 2.2 | 0.4167 | 0.5556 | 0.4762 | 0.2667 | 0.6154 | 0 | 0.5 | 0.9464 | 3 |
| V3a: Hybrid Ghost Graph (0.50B + 0.20T + 0.30M) | 3.82 | 1 | 0.7778 | 0.875 | 0.84 | 0 | 0.1111 | 0 | 1 | 3 |
| V3b: Hybrid Tuned (0.45B + 0.20T + 0.35M) | 3.61 | 1 | 0.7778 | 0.875 | 0.84 | 0 | 0.1111 | 0 | 1 | 3 |

## 4. Inspected V3a Cluster Output

### Scenario 1 (Dense Multi-Day)
- **Python · Programming · Oriented** (confidence: `0.761`, `high`, 4 tabs): t_py_1, t_py_2, t_py_3, t_py_4
- **Cs401 · Lab · Synchronization** (confidence: `0.571`, `medium`, 5 tabs): t_os_1, t_os_2, t_os_3, t_os_4, t_os_5
- **Calibration · Regression · Tabular** (confidence: `0.66`, `high`, 4 tabs): t_ml_2, t_ml_1, t_ml_3, t_ml_4
- **Engineer · Software · Backend** (confidence: `0.788`, `high`, 3 tabs): t_job_1, t_job_2, t_job_3
- **Unassigned tabs:** t_hub_gmail, t_hub_search, t_noise_weather, t_noise_news, t_noise_transient

### Scenario 2 (Sparse Cold-Start)
- **Tokio · Asynchronous · Rust** (confidence: `0.599`, `medium`, 3 tabs): s_rust_1, s_rust_2, s_rust_3
- **Production · Build · Vite** (confidence: `0.778`, `high`, 2 tabs): s_vite_1, s_vite_2
- **Apartments · Seattle · Rent** (confidence: `0.633`, `high`, 3 tabs): s_apt_1, s_apt_2, s_apt_3
- **Unassigned tabs:** s_vite_3, s_hub_mail, s_orphan_1

## 5. Final Algorithm Decision

We select **V3 Hybrid Ghost Graph** (`0.50 B + 0.20 T + 0.30 M` with non-utility bridge-hub LCC dampening, cross-session co-revisit temporal scoring, domain-non-proof semantic weighting, single-visit orphan guard, Louvain community detection, cohesion gating, and hysteresis) for the production Ghost Tab engine.
