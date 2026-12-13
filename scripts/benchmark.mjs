/**
 * Benchmarks V1 (Time+Domain), V2 (Behaviour Graph), and V3 (Hybrid Ghost Graph)
 * on the synthetic browsing dataset and outputs exact metrics + ALGORITHM_EVALUATION.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  clusterV1TimeDomain,
  clusterV2BehaviourGraph,
  clusterV3HybridGraph
} from '../src/background/graphEngine.js';
import {
  buildSyntheticDataset,
  buildSparseColdstartDataset
} from './generateDataset.mjs';

function comb2(n) {
  return n < 2 ? 0 : (n * (n - 1)) / 2;
}

/**
 * Computes Precision, Recall, F1 (pairwise co-assignment on ground-truth activity tabs),
 * Adjusted Rand Index (Hubert & Arabie), Incorrect Grouping Rate, Unassigned Tab Rate,
 * Noise Contamination Rate, and Streaming Stability across 60%/80%/100% checkpoints.
 */
export function evaluateClustering(tabs, result, events, runFn) {
  const activityTabs = tabs.filter((t) => t.activityId !== null);
  const noiseTabs = tabs.filter((t) => t.activityId === null);

  // Pairwise metrics over ground-truth activity tabs
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (let i = 0; i < activityTabs.length; i++) {
    for (let j = i + 1; j < activityTabs.length; j++) {
      const a = activityTabs[i];
      const b = activityTabs[j];
      const sameTruth = a.activityId === b.activityId;
      const predA = result.assignmentMap.get(a.id);
      const predB = result.assignmentMap.get(b.id);
      const samePred = Boolean(predA && predB && predA === predB);

      if (sameTruth && samePred) tp += 1;
      else if (!sameTruth && samePred) fp += 1;
      else if (sameTruth && !samePred) fn += 1;
    }
  }

  // Also count noise tabs falsely co-clustered with any tab in incorrect grouping rate
  let allPredictedPairs = fp + tp;
  let noiseFalsePairs = 0;
  for (const cl of result.clusters) {
    const clTabs = cl.tabIds.map((id) => tabs.find((t) => t.id === id)).filter(Boolean);
    for (let i = 0; i < clTabs.length; i++) {
      for (let j = i + 1; j < clTabs.length; j++) {
        if (clTabs[i].activityId === null || clTabs[j].activityId === null) {
          noiseFalsePairs += 1;
        }
      }
    }
  }
  const totalPredPairs = allPredictedPairs + noiseFalsePairs;
  const incorrectGroupingRate = totalPredPairs > 0 ? (fp + noiseFalsePairs) / totalPredPairs : 0;

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Adjusted Rand Index over activityTabs (unassigned gets unique singleton label)
  const truthLabels = activityTabs.map((t) => t.activityId);
  const predLabels = activityTabs.map((t, idx) => result.assignmentMap.get(t.id) || `__single_${idx}`);
  const ari = computeARI(truthLabels, predLabels);

  const unassignedActivityTabs = activityTabs.filter((t) => !result.assignmentMap.get(t.id)).length;
  const unassignedTabRate = unassignedActivityTabs / Math.max(activityTabs.length, 1);

  const absorbedNoiseTabs = noiseTabs.filter((t) => Boolean(result.assignmentMap.get(t.id))).length;
  const noiseContaminationRate = absorbedNoiseTabs / Math.max(noiseTabs.length, 1);

  // Streaming stability across 60%, 80%, 100% of events
  const stability = runFn ? computeStability(tabs, events, runFn) : null;

  return {
    precision: round(precision),
    recall: round(recall),
    f1: round(f1),
    ari: round(ari),
    incorrectGroupingRate: round(incorrectGroupingRate),
    unassignedTabRate: round(unassignedTabRate),
    noiseContaminationRate: round(noiseContaminationRate),
    clusterCount: result.clusters.length,
    stability: stability !== null ? round(stability) : null
  };
}

function computeARI(labelsA, labelsB) {
  const n = labelsA.length;
  if (n < 2) return 1;
  const contingency = new Map();
  const rowSums = new Map();
  const colSums = new Map();

  for (let i = 0; i < n; i++) {
    const a = labelsA[i];
    const b = labelsB[i];
    const key = `${a}|||${b}`;
    contingency.set(key, (contingency.get(key) || 0) + 1);
    rowSums.set(a, (rowSums.get(a) || 0) + 1);
    colSums.set(b, (colSums.get(b) || 0) + 1);
  }

  let sumComb = 0;
  for (const c of contingency.values()) sumComb += comb2(c);
  let sumRow = 0;
  for (const r of rowSums.values()) sumRow += comb2(r);
  let sumCol = 0;
  for (const c of colSums.values()) sumCol += comb2(c);

  const totalComb = comb2(n);
  const expected = (sumRow * sumCol) / Math.max(totalComb, 1);
  const maxIndex = 0.5 * (sumRow + sumCol);
  const denom = maxIndex - expected;
  if (denom === 0) return 1;
  return (sumComb - expected) / denom;
}

function computeStability(tabs, events, runFn) {
  const checkpoints = [0.6, 0.8, 1.0];
  const outputs = checkpoints.map((frac) => {
    const slice = events.slice(0, Math.floor(events.length * frac));
    const seenIds = new Set(slice.map((e) => e.tabId));
    const activeTabs = tabs.filter((t) => seenIds.has(t.id));
    return { activeTabs, res: runFn(activeTabs, slice) };
  });

  let agreements = [];
  for (let k = 0; k < outputs.length - 1; k++) {
    const prev = outputs[k];
    const next = outputs[k + 1];
    const shared = prev.activeTabs.filter((t) => t.activityId !== null);
    let same = 0;
    let total = 0;
    for (let i = 0; i < shared.length; i++) {
      for (let j = i + 1; j < shared.length; j++) {
        const a = shared[i].id;
        const b = shared[j].id;
        const p1 = prev.res.assignmentMap.get(a);
        const p2 = prev.res.assignmentMap.get(b);
        const n1 = next.res.assignmentMap.get(a);
        const n2 = next.res.assignmentMap.get(b);
        const same1 = Boolean(p1 && p2 && p1 === p2);
        const same2 = Boolean(n1 && n2 && n1 === n2);
        if (same1 === same2) same += 1;
        total += 1;
      }
    }
    agreements.push(total > 0 ? same / total : 1);
  }
  return agreements.reduce((a, b) => a + b, 0) / agreements.length;
}

function round(v) {
  return Number(v.toFixed(4));
}

export function runAllBenchmarks() {
  const denseDataset = buildSyntheticDataset(42);
  const sparseDataset = buildSparseColdstartDataset(101);

  const variants = [
    {
      name: 'V1: Time + Domain Baseline',
      fn: (t, e) => clusterV1TimeDomain(t, e)
    },
    {
      name: 'V2: Behaviour Graph + Louvain',
      fn: (t, e) => clusterV2BehaviourGraph(t, e)
    },
    {
      name: 'V3a: Hybrid Ghost Graph (0.50B + 0.20T + 0.30M)',
      fn: (t, e) => clusterV3HybridGraph(t, e, {}, { wB: 0.50, wT: 0.20, wM: 0.30 })
    },
    {
      name: 'V3b: Hybrid Tuned (0.45B + 0.20T + 0.35M)',
      fn: (t, e) => clusterV3HybridGraph(t, e, {}, { wB: 0.45, wT: 0.20, wM: 0.35 })
    }
  ];

  const evalSet = (ds) =>
    variants.map((v) => {
      const start = performance.now();
      const res = v.fn(ds.tabs, ds.events);
      const runtimeMs = Number((performance.now() - start).toFixed(2));
      const metrics = evaluateClustering(ds.tabs, res, ds.events, v.fn);
      return { name: v.name, runtimeMs, ...metrics, clusters: res.clusters, unassigned: res.unassigned };
    });

  return {
    dataset: denseDataset,
    sparseDataset,
    rows: evalSet(denseDataset),
    sparseRows: evalSet(sparseDataset)
  };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('benchmark.mjs')) {
  const { dataset, sparseDataset, rows, sparseRows } = runAllBenchmarks();
  const dataDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'synthetic_dataset.json'), JSON.stringify({ dense: dataset, sparse: sparseDataset }, null, 2));

  const toTable = (rs) =>
    rs.map(({ name, runtimeMs, precision, recall, f1, ari, incorrectGroupingRate, unassignedTabRate, noiseContaminationRate, stability, clusterCount }) => ({
      Algorithm: name,
      ms: runtimeMs,
      Prec: precision,
      Rec: recall,
      F1: f1,
      ARI: ari,
      IGR: incorrectGroupingRate,
      UTR: unassignedTabRate,
      Noise: noiseContaminationRate,
      Stab: stability,
      Clusters: clusterCount
    }));

  console.log('=== Scenario 1: Dense Multi-Day Interleaved ===');
  console.table(toTable(rows));
  console.log('=== Scenario 2: Sparse Cold-Start ===');
  console.table(toTable(sparseRows));

  const v3a = rows.find((r) => r.name.startsWith('V3a'));
  const v3aSparse = sparseRows.find((r) => r.name.startsWith('V3a'));
  const md = `# Ghost Tab — Algorithm Comparison & Synthetic Validation Report

**Datasets:** \`data/synthetic_dataset.json\`
- **Scenario 1 (Dense Multi-Day Interleaved):** ${dataset.tabs.length} tabs, ${dataset.events.length} events across 3 sessions spanning 50+ hours (${dataset.metadata.activities.join(', ')})
- **Scenario 2 (Sparse Cold-Start):** ${sparseDataset.tabs.length} tabs, ${sparseDataset.events.length} events with minimal switching (${sparseDataset.metadata.activities.join(', ')})

## 1. Synthetic Dataset Design & Limitations

### Included Difficult Cases
${dataset.metadata.difficultCases.map((c) => `- ${c}`).join('\n')}
- Cold-start sparse switching (1–2 visits per tab across multiple domains + same-domain traps)

### Dataset Limitations
- Transition dwell times and return-loop probabilities are stochastically simulated (seeds \`42\` and \`101\`) rather than captured from long-term human participant telemetry.
- Semantic similarity operates solely on page titles and URL path tokens (per Ghost Tab's zero-scraping privacy invariant); tabs with opaque titles (e.g., generic dashboards) and sparse transitions remain intentionally hard and are routed to Unassigned/Suggestions rather than forced.

## 2. Benchmark Results — Scenario 1 (Dense Multi-Day Interleaved)

| Algorithm | Runtime (ms) | Precision | Recall | F1 | ARI | Incorrect Grouping Rate | Unassigned Tab Rate | Noise Contamination | Stability (60%→100%) | Clusters |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${rows
  .map(
    (r) =>
      `| ${r.name} | ${r.runtimeMs} | ${r.precision} | ${r.recall} | ${r.f1} | ${r.ari} | ${r.incorrectGroupingRate} | ${r.unassignedTabRate} | ${r.noiseContaminationRate} | ${r.stability} | ${r.clusterCount} |`
  )
  .join('\n')}

## 3. Benchmark Results — Scenario 2 (Sparse Cold-Start)

| Algorithm | Runtime (ms) | Precision | Recall | F1 | ARI | Incorrect Grouping Rate | Unassigned Tab Rate | Noise Contamination | Stability (60%→100%) | Clusters |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${sparseRows
  .map(
    (r) =>
      `| ${r.name} | ${r.runtimeMs} | ${r.precision} | ${r.recall} | ${r.f1} | ${r.ari} | ${r.incorrectGroupingRate} | ${r.unassignedTabRate} | ${r.noiseContaminationRate} | ${r.stability} | ${r.clusterCount} |`
  )
  .join('\n')}

## 4. Inspected V3a Cluster Output

### Scenario 1 (Dense Multi-Day)
${v3a.clusters
  .map(
    (c) =>
      `- **${c.suggestedName}** (confidence: \`${c.confidence}\`, \`${c.uncertainty}\`, ${c.tabIds.length} tabs): ${c.tabIds.join(', ')}`
  )
  .join('\n')}
- **Unassigned tabs:** ${v3a.unassigned.join(', ') || 'None'}

### Scenario 2 (Sparse Cold-Start)
${v3aSparse.clusters
  .map(
    (c) =>
      `- **${c.suggestedName}** (confidence: \`${c.confidence}\`, \`${c.uncertainty}\`, ${c.tabIds.length} tabs): ${c.tabIds.join(', ')}`
  )
  .join('\n')}
- **Unassigned tabs:** ${v3aSparse.unassigned.join(', ') || 'None'}

## 5. Final Algorithm Decision

We select **V3 Hybrid Ghost Graph** (\`0.50 B + 0.20 T + 0.30 M\` with non-utility bridge-hub LCC dampening, cross-session co-revisit temporal scoring, domain-non-proof semantic weighting, single-visit orphan guard, Louvain community detection, cohesion gating, and hysteresis) for the production Ghost Tab engine.
`;

  fs.writeFileSync(path.resolve(process.cwd(), 'ALGORITHM_EVALUATION.md'), md);
  console.log('\nWrote ALGORITHM_EVALUATION.md and data/synthetic_dataset.json');
}
