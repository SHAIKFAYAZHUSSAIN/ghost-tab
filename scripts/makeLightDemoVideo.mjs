/**
 * Generates a 30.0-second 1080p Light-Mode Chrome product demo video for Ghost Tab.
 * Scenes:
 *  1 (0-7s): Crowded Chrome window (24 tabs: Python, AI research, Web dev), switching tasks
 *  2 (7-15s): Ghost Tab Side Panel opens, detects & organizes activities
 *  3 (15-22s): Click activity -> saved Purpose, Notes, Progress, Next Action
 *  4 (22-27s): Click "Resume Activity" -> reuses open tabs & restores missing tabs
 *  5 (27-30s): Clean Chrome window + Ghost Tab Side Panel + closing text
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const MEDIA_DIR = path.join(ROOT, 'media');
const TMP_DIR = path.join(MEDIA_DIR, '.tmp_light_video');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const FPS = 24;
const DURATION_SEC = 30;
const TOTAL_FRAMES = FPS * DURATION_SEC; // 720 frames

function getFfmpegPath() {
  const out = execFileSync(
    'python',
    ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],
    { encoding: 'utf8' }
  ).trim();
  if (!out || !fs.existsSync(out)) {
    throw new Error(`ffmpeg binary not found: ${out}`);
  }
  return out;
}

function generateCalmAudioWav(wavPath, durationSec = 30.0) {
  const pyScript = `
import math, struct, wave

sr = 44100
dur = ${durationSec}
n_samples = int(sr * dur)

# Gentle warm major/add9 acoustic-electric pad progression
chords = [
    (0.0, 7.0, [261.63, 329.63, 392.00, 493.88]),   # Cmaj7
    (7.0, 15.0, [220.00, 261.63, 329.63, 392.00]),  # Am7
    (15.0, 22.0, [174.61, 261.63, 329.63, 392.00]), # Fmaj9
    (22.0, 30.0, [196.00, 246.94, 293.66, 392.00]), # G6
]

# Soft mouse click / UI pop cues matching transitions
clicks = [1.8, 3.8, 5.5, 8.8, 10.6, 15.8, 22.8]

frames = bytearray()
for i in range(n_samples):
    t = i / sr
    env_master = min(1.0, t / 0.6) * min(1.0, max(0.0, (dur - t) / 1.0))
    val = 0.0
    for start, end, freqs in chords:
        if start - 0.4 <= t <= end + 0.4:
            fi = min(1.0, max(0.0, (t - (start - 0.4)) / 0.8))
            fo = min(1.0, max(0.0, ((end + 0.4) - t) / 0.8))
            ce = fi * fo
            for idx, f in enumerate(freqs):
                val += math.sin(2.0 * math.pi * f * t) * (0.042 / (1 + idx * 0.25)) * ce
                val += math.sin(2.0 * math.pi * (f * 0.5) * t) * 0.015 * ce

    for ct in clicks:
        if ct <= t <= ct + 0.08:
            dt = t - ct
            ce = math.exp(-dt * 55.0)
            val += math.sin(2.0 * math.pi * 1150.0 * t) * 0.09 * ce

    sample = max(-0.95, min(0.95, val * env_master))
    s16 = int(sample * 32767)
    frames.extend(struct.pack('<hh', s16, s16))

with wave.open(r'${wavPath.replace(/\\/g, '\\\\')}', 'wb') as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(sr)
    wf.writeframes(bytes(frames))
`;
  execFileSync('python', ['-c', pyScript], { stdio: 'inherit' });
}

function buildLightChromeHtml() {
  const crowdedTabs = [
    { t: '9. Classes — Python 3.13', c: '#3776ab', u: 'https://docs.python.org/3/tutorial/classes.html', g: 'py' },
    { t: 'Async IO in Python', c: '#0d9488', u: 'https://realpython.com/async-io-python/', g: 'py' },
    { t: 'Attention Is All You Need', c: '#b91c1c', u: 'https://arxiv.org/abs/1706.03762', g: 'ai' },
    { t: 'Vite | Next Gen Tooling', c: '#646cff', u: 'https://vite.dev/guide/build.html', g: 'web' },
    { t: 'Python super() - SO', c: '#f48024', u: 'https://stackoverflow.com/questions/576169/python-super', g: 'py' },
    { t: 'PyTorch Tensor Docs', c: '#ee4c2c', u: 'https://pytorch.org/docs/stable/tensors.html', g: 'ai' },
    { t: 'React useEffect Hook', c: '#087ea4', u: 'https://react.dev/reference/react/useEffect', g: 'web' },
    { t: 'Inbox (18) - Gmail', c: '#ea4335', u: 'https://mail.google.com/mail/u/0/#inbox', g: 'hub' },
    { t: 'HuggingFace Transformers', c: '#eab308', u: 'https://huggingface.co/docs/transformers', g: 'ai' },
    { t: 'CSS Grid Layout - MDN', c: '#111827', u: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout', g: 'web' },
    { t: 'pytest fixtures guide', c: '#009fe3', u: 'https://docs.pytest.org/en/stable/explanation/fixtures.html', g: 'py' },
    { t: 'scikit-learn Linear', c: '#f97316', u: 'https://scikit-learn.org/stable/modules/linear_model.html', g: 'ai' },
    { t: 'GitHub - web-app-ui', c: '#1f2937', u: 'https://github.com/team/web-app-ui/pulls', g: 'web' },
    { t: 'Pandas DataFrame API', c: '#150458', u: 'https://pandas.pydata.org/docs/reference/frame.html', g: 'py' },
    { t: 'arXiv:2608.09107 ITO', c: '#b91c1c', u: 'https://arxiv.org/abs/2608.09107', g: 'ai' },
    { t: 'Chrome sidePanel API', c: '#1a73e8', u: 'https://developer.chrome.com/docs/extensions/reference/api/sidePanel', g: 'web' },
    { t: 'Decorators in Python', c: '#0d9488', u: 'https://realpython.com/primer-on-python-decorators/', g: 'py' },
    { t: 'LoRA Fine-Tuning Notes', c: '#2563eb', u: 'https://docs.google.com/document/d/lora-notes', g: 'ai' },
    { t: 'Tailwind Flex & Gap', c: '#06b6d4', u: 'https://tailwindcss.com/docs/flex', g: 'web' },
    { t: 'Google Search - async', c: '#4285f4', u: 'https://www.google.com/search?q=python+async', g: 'hub' },
    { t: 'Kaggle Tabular Dataset', c: '#20beff', u: 'https://www.kaggle.com/datasets/tabular-bench', g: 'ai' },
    { t: 'MDN Fetch API', c: '#111827', u: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API', g: 'web' },
    { t: 'Local Weather', c: '#0284c7', u: 'https://weather.com/today', g: 'noise' },
    { t: 'Python Typing Docs', c: '#3776ab', u: 'https://docs.python.org/3/library/typing.html', g: 'py' }
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1920px;
    height: 1080px;
    overflow: hidden;
    background: #eef1f5;
    color: #1f2937;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
    position: relative;
  }

  /* Outer desktop backdrop (clean light grey studio frame) */
  .desktop-frame {
    position: absolute;
    inset: 0;
    padding: 28px 36px 96px;
    display: flex;
    flex-direction: column;
    background: #e9edf2;
  }

  /* Authentic Light-Mode Google Chrome Window */
  .chrome-window {
    flex: 1;
    background: #ffffff;
    border-radius: 12px;
    border: 1px solid #cbd5e1;
    box-shadow: 0 18px 44px rgba(15, 23, 42, 0.12);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  /* Chrome Tab Strip (Light Grey #dfe3e8) */
  .tab-bar {
    height: 44px;
    background: #dfe3e8;
    display: flex;
    align-items: flex-end;
    padding: 6px 12px 0;
    gap: 2px;
    user-select: none;
  }

  .tabs-container {
    display: flex;
    align-items: flex-end;
    flex: 1;
    min-width: 0;
    gap: 2px;
  }

  .chrome-tab {
    height: 36px;
    flex: 1 1 0;
    min-width: 58px;
    max-width: 190px;
    background: #eef0f3;
    border-radius: 8px 8px 0 0;
    padding: 0 8px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #475569;
    border-right: 1px solid #cbd5e1;
    overflow: hidden;
    position: relative;
  }

  .chrome-tab.active {
    background: #ffffff;
    color: #0f172a;
    font-weight: 600;
    border-right-color: transparent;
    box-shadow: 0 -1px 4px rgba(0,0,0,0.05);
    z-index: 2;
  }

  .chrome-tab.grouped-ai {
    box-shadow: inset 0 3px 0 #4338ca;
    background: #f5f7ff;
    color: #1e1b4b;
  }
  .chrome-tab.grouped-ai.active {
    background: #ffffff;
    box-shadow: inset 0 3px 0 #4338ca;
  }

  .tab-fav {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #ffffff;
    font-size: 9px;
    font-weight: 700;
  }

  .tab-lbl {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
  }

  .tab-x {
    font-size: 13px;
    color: #64748b;
    flex-shrink: 0;
  }

  .new-tab-plus {
    width: 30px;
    height: 30px;
    margin-left: 4px;
    margin-bottom: 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    color: #475569;
    flex-shrink: 0;
  }

  .win-controls {
    display: flex;
    gap: 14px;
    padding: 0 8px 10px 14px;
    color: #475569;
    font-size: 13px;
    flex-shrink: 0;
  }

  /* Chrome Toolbar / Omnibox */
  .toolbar {
    height: 46px;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    padding: 0 14px;
    gap: 10px;
  }

  .nav-btns {
    display: flex;
    gap: 8px;
    color: #475569;
    font-size: 16px;
    padding-right: 4px;
  }

  .omnibox {
    flex: 1;
    height: 32px;
    background: #f1f3f4;
    border-radius: 999px;
    display: flex;
    align-items: center;
    padding: 0 16px;
    gap: 8px;
    font-size: 13.5px;
    color: #334155;
    border: 1px solid #e2e8f0;
  }

  .ext-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-left: 8px;
  }

  .ext-icon {
    width: 30px;
    height: 30px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 800;
  }
  .ext-ghost {
    background: #eef2ff;
    color: #4338ca;
    border: 1px solid #c7d2fe;
  }
  .ext-ghost.active {
    background: #4338ca;
    color: #ffffff;
    border-color: #4338ca;
  }
  .ext-generic {
    background: #f1f5f9;
    color: #64748b;
  }

  /* Main Browser Split: Webpage + Ghost Tab Side Panel */
  .workspace {
    flex: 1;
    display: flex;
    min-height: 0;
    background: #ffffff;
  }

  .webpage {
    flex: 1;
    padding: 40px 56px;
    background: #ffffff;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .site-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16px;
    border-bottom: 1px solid #e2e8f0;
  }
  .site-brand {
    font-size: 20px;
    font-weight: 700;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .site-badge {
    font-size: 12px;
    font-weight: 600;
    padding: 3px 10px;
    border-radius: 999px;
    background: #f1f5f9;
    color: #475569;
  }
  .page-h1 {
    font-size: 32px;
    font-weight: 750;
    color: #0f172a;
    letter-spacing: -0.02em;
  }
  .page-lead {
    font-size: 17px;
    line-height: 1.6;
    color: #334155;
    max-width: 900px;
  }
  .code-block {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 20px 24px;
    font-family: Consolas, ui-monospace, monospace;
    font-size: 15px;
    line-height: 1.65;
    color: #1e293b;
    max-width: 860px;
  }
  .page-cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 420px));
    gap: 16px;
    margin-top: 8px;
  }
  .page-subcard {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 18px;
  }
  .page-subcard h4 { font-size: 16px; color: #0f172a; margin-bottom: 6px; }
  .page-subcard p { font-size: 14px; color: #475569; line-height: 1.5; }

  /* Ghost Tab Light-Mode Side Panel (Matches real extension UI) */
  .side-panel {
    width: 0px;
    opacity: 0;
    background: #f8fafc;
    border-left: 1px solid #e2e8f0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    flex-shrink: 0;
  }

  .sp-wrap {
    width: 440px;
    padding: 18px 18px 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    height: 100%;
  }

  .sp-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
  }
  .sp-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .sp-title-row h2 {
    font-size: 19px;
    font-weight: 700;
    color: #0f172a;
  }
  .sp-pill {
    font-size: 11.5px;
    font-weight: 600;
    padding: 2px 9px;
    border-radius: 999px;
    background: #ccfbf1;
    color: #0f766e;
  }
  .sp-sub {
    font-size: 12px;
    color: #64748b;
    margin-top: 2px;
  }

  .sp-search {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 13px;
    color: #94a3b8;
  }

  .sp-sec-label {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748b;
  }

  .gt-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 13px 14px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  }
  .gt-card.suggested {
    border-color: #6366f1;
    background: linear-gradient(180deg, #eef2ff 0%, #ffffff 48%);
  }
  .gt-card.focused {
    border-color: #4338ca;
    box-shadow: 0 0 0 2px rgba(67, 56, 202, 0.16);
  }

  .gt-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .gt-card-title {
    font-size: 15px;
    font-weight: 650;
    color: #0f172a;
  }
  .gt-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    background: #ccfbf1;
    color: #0f766e;
  }
  .gt-card-meta {
    font-size: 12px;
    color: #64748b;
    margin-top: 4px;
  }
  .gt-card-tabs {
    margin-top: 8px;
    padding-left: 16px;
    font-size: 12px;
    color: #475569;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .gt-btn-row {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }
  .gt-btn {
    padding: 7px 12px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 600;
    border: 1px solid #e2e8f0;
    background: #f1f5f9;
    color: #0f172a;
  }
  .gt-btn.primary {
    background: #4338ca;
    border-color: #4338ca;
    color: #ffffff;
  }
  .gt-btn.primary.pressed {
    background: #312e81;
    transform: scale(0.97);
  }

  /* Activity Details View inside Side Panel */
  .gt-detail-head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 10px;
    border-bottom: 1px solid #e2e8f0;
  }
  .gt-back {
    font-size: 14px;
    color: #475569;
    padding: 4px 8px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
  }
  .gt-field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-bottom: 9px;
  }
  .gt-field label {
    font-size: 11px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .gt-input-box {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    padding: 7px 10px;
    font-size: 12.5px;
    color: #0f172a;
    line-height: 1.4;
  }

  .gt-tab-list {
    border: 1px solid #e2e8f0;
    border-radius: 9px;
    background: #ffffff;
    overflow: hidden;
  }
  .gt-tab-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 10px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 12.5px;
    color: #0f172a;
  }
  .gt-tab-row:last-child { border-bottom: none; }
  .gt-dot-open {
    width: 7px; height: 7px; border-radius: 50%; background: #10b981; display: inline-block; margin-right: 6px;
  }
  .gt-dot-saved {
    width: 7px; height: 7px; border-radius: 50%; background: #cbd5e1; display: inline-block; margin-right: 6px;
  }
  .gt-tag-sm {
    font-size: 11px;
    color: #64748b;
  }

  .sp-toast {
    background: #0f172a;
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 600;
    padding: 9px 12px;
    border-radius: 8px;
    display: none;
  }

  /* Clean Light-Mode On-Screen Caption Bar */
  .caption-bar {
    position: absolute;
    bottom: 22px;
    left: 50%;
    transform: translateX(-50%);
    background: #ffffff;
    border: 1px solid #cbd5e1;
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12);
    border-radius: 12px;
    padding: 13px 30px;
    font-size: 24px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: -0.01em;
    white-space: nowrap;
    z-index: 40;
  }

  /* Mouse Pointer */
  .cursor {
    position: absolute;
    width: 26px;
    height: 26px;
    z-index: 50;
    pointer-events: none;
  }
</style>
</head>
<body>
  <div class="desktop-frame">
    <div class="chrome-window">
      <!-- Chrome Tab Bar -->
      <div class="tab-bar">
        <div class="tabs-container" id="tabsContainer">
          ${crowdedTabs
            .map(
              (tab, idx) => `
            <div class="chrome-tab ${idx === 0 ? 'active' : ''}" data-idx="${idx}" data-group="${tab.g}">
              <span class="tab-fav" style="background:${tab.c}">${tab.t.charAt(0)}</span>
              <span class="tab-lbl">${tab.t}</span>
              <span class="tab-x">×</span>
            </div>`
            )
            .join('')}
        </div>
        <div class="new-tab-plus">+</div>
        <div class="win-controls"><span>—</span><span>□</span><span>×</span></div>
      </div>

      <!-- Chrome Toolbar / Address Bar -->
      <div class="toolbar">
        <div class="nav-btns"><span>←</span><span>→</span><span>↻</span></div>
        <div class="omnibox" id="omnibox">
          <span style="color:#64748b;">🔒</span>
          <span id="omniUrl">https://docs.python.org/3/tutorial/classes.html</span>
        </div>
        <div class="ext-bar">
          <div class="ext-icon ext-generic">★</div>
          <div class="ext-icon ext-ghost" id="ghostToolbarIcon">G</div>
          <div class="ext-icon ext-generic">⋮</div>
        </div>
      </div>

      <!-- Workspace: Webpage + Side Panel -->
      <div class="workspace">
        <main class="webpage" id="webpage"></main>

        <aside class="side-panel" id="sidePanel">
          <div class="sp-wrap" id="spWrap"></div>
        </aside>
      </div>
    </div>
  </div>

  <div class="caption-bar" id="captionBar">Too many tabs. Too many tasks. Where did I leave off?</div>

  <svg id="cursor" class="cursor" viewBox="0 0 24 24" style="left: 110px; top: 46px;">
    <path d="M4 2L20 11L12 13.5L9.5 21L4 2Z" fill="#0f172a" stroke="#ffffff" stroke-width="1.8"/>
  </svg>

<script>
  const TABS = ${JSON.stringify(crowdedTabs)};

  const PAGES = {
    py: {
      site: 'Python 3.13 Documentation',
      badge: 'docs.python.org',
      h1: '9. Classes & Object-Oriented Programming',
      lead: 'Classes provide a means of bundling data and functionality together. Creating a new class creates a new type of object, allowing new instances of that type to be made.',
      code: \`class ActivityTracker:\\n    def __init__(self, topic: str):\\n        self.topic = topic\\n        self.tabs = []\\n\\n    def add_tab(self, url: str) -> None:\\n        self.tabs.append(url)\`,
      c1Title: 'Inheritance & super()',
      c1Body: 'Derived classes override methods and delegate cleanly via built-in super() resolution.',
      c2Title: 'Dataclasses & Typing',
      c2Body: 'Use type hints and @dataclass decorators to structure lightweight state models.'
    },
    ai: {
      site: 'arXiv · Computer Science > Machine Learning',
      badge: 'arxiv.org/abs/1706.03762',
      h1: 'Attention Is All You Need — Transformer Architecture',
      lead: 'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.',
      code: \`Attention(Q, K, V) = softmax((Q · K^T) / sqrt(d_k)) · V\\n\\nMultiHead(Q, K, V) = Concat(head_1, ..., head_h) · W^O\`,
      c1Title: 'Scaled Dot-Product Attention',
      c1Body: 'Computes compatibility weights across sequence tokens in parallel without sequential bottlenecks.',
      c2Title: 'Training & Calibration Notes',
      c2Body: 'Compare baseline cross-entropy calibration against Ridge/temperature scaling on tabular splits.'
    },
    web: {
      site: 'React Reference · Built-in Hooks',
      badge: 'react.dev',
      h1: 'useEffect — Synchronizing with External Systems',
      lead: 'useEffect is a React Hook that lets you synchronize a component with an external system such as browser storage, subscriptions, or Chrome extension events.',
      code: \`useEffect(() => {\\n  const unsubscribe = subscribeToStateChanges(() => {\\n    loadDashboardState();\\n  });\\n  return () => unsubscribe();\\n}, [loadDashboardState]);\`,
      c1Title: 'Cleanup Functions',
      c1Body: 'Always return a cleanup callback so Chrome runtime listeners detach cleanly on unmount.',
      c2Title: 'Vite Multi-Entry Bundle',
      c2Body: 'Compile Side Panel React assets separately from the Manifest V3 background service worker.'
    }
  };

  function renderWebpage(groupKey) {
    const p = PAGES[groupKey] || PAGES.py;
    return \`
      <div class="site-header">
        <div class="site-brand">\${p.site}</div>
        <span class="site-badge">\${p.badge}</span>
      </div>
      <div class="page-h1">\${p.h1}</div>
      <p class="page-lead">\${p.lead}</p>
      <pre class="code-block">\${p.code}</pre>
      <div class="page-cards">
        <div class="page-subcard">
          <h4>\${p.c1Title}</h4>
          <p>\${p.c1Body}</p>
        </div>
        <div class="page-subcard">
          <h4>\${p.c2Title}</h4>
          <p>\${p.c2Body}</p>
        </div>
      </div>
    \`;
  }

  function renderDashboardPanel(showDetectedBanner = false, resumed = false) {
    return \`
      <div class="sp-top">
        <div>
          <div class="sp-title-row">
            <h2>Ghost Tab</h2>
            <span class="sp-pill">Observing</span>
          </div>
          <div class="sp-sub">Your browser remembers where you left off.</div>
        </div>
      </div>
      <div class="sp-search">Search activities, notes, or open tabs…</div>
      <div class="sp-sec-label">\${resumed ? 'Active Activities (3)' : 'Detected Activities (3)'}</div>

      <div class="gt-card \${showDetectedBanner ? 'suggested' : ''}">
        <div class="gt-card-head">
          <span class="gt-card-title">Python Learning</span>
          <span class="gt-badge">\${resumed ? 'Active' : '88% match'}</span>
        </div>
        <div class="gt-card-meta">5 tabs · docs.python.org, realpython.com, stackoverflow.com</div>
        <div class="gt-card-tabs">
          <div>• 9. Classes — Python 3.13</div>
          <div>• Async IO in Python</div>
          <div>• Python super() - Stack Overflow</div>
        </div>
      </div>

      <div class="gt-card \${showDetectedBanner ? 'suggested focused' : 'focused'}">
        <div class="gt-card-head">
          <span class="gt-card-title">AI Research</span>
          <span class="gt-badge">\${resumed ? 'Active' : '91% match'}</span>
        </div>
        <div class="gt-card-meta">5 tabs · arxiv.org, pytorch.org, huggingface.co</div>
        <div class="gt-card-tabs">
          <div>• Attention Is All You Need</div>
          <div>• PyTorch Tensor Docs</div>
          <div>• HuggingFace Transformers</div>
        </div>
        \${resumed ? \`<div class="gt-btn-row"><button class="gt-btn primary">Resume Activity</button><button class="gt-btn">Details</button></div>\` : ''}
      </div>

      <div class="gt-card \${showDetectedBanner ? 'suggested' : ''}">
        <div class="gt-card-head">
          <span class="gt-card-title">Web Development</span>
          <span class="gt-badge">\${resumed ? 'Active' : '85% match'}</span>
        </div>
        <div class="gt-card-meta">5 tabs · react.dev, vite.dev, developer.mozilla.org</div>
        <div class="gt-card-tabs">
          <div>• React useEffect Hook</div>
          <div>• Vite | Next Gen Tooling</div>
          <div>• Chrome sidePanel API</div>
        </div>
      </div>
    \`;
  }

  function renderDetailsPanel(resumePressed = false, showToast = false) {
    return \`
      <div class="gt-detail-head">
        <span class="gt-back">←</span>
        <div>
          <div style="font-size:16px;font-weight:700;color:#0f172a;">AI Research</div>
          <div style="font-size:11.5px;color:#64748b;">Active · 5 related tabs</div>
        </div>
      </div>

      <div class="gt-btn-row" style="margin-top:0;">
        <button class="gt-btn primary \${resumePressed ? 'pressed' : ''}">▶ Resume Activity</button>
        <button class="gt-btn">Pause</button>
      </div>

      \${showToast ? '<div class="sp-toast" style="display:block;">Resumed: 2 reused, 3 restored (0 duplicates)</div>' : ''}

      <div class="gt-card">
        <div class="gt-field">
          <label>Purpose</label>
          <div class="gt-input-box">Compare Transformer attention scaling with HuggingFace benchmarks</div>
        </div>
        <div class="gt-field">
          <label>Progress</label>
          <div class="gt-input-box">Completed paper Section 3.2 &amp; PyTorch tensor check</div>
        </div>
        <div class="gt-field">
          <label>Next Action</label>
          <div class="gt-input-box">Run calibration script on Kaggle tabular split</div>
        </div>
        <div class="gt-field" style="margin-bottom:0;">
          <label>Notes</label>
          <div class="gt-input-box">Check LoRA fine-tuning doc before switching models</div>
        </div>
      </div>

      <div class="sp-sec-label">Activity Tabs (5)</div>
      <div class="gt-tab-list">
        <div class="gt-tab-row"><span><i class="gt-dot-open"></i>Attention Is All You Need</span><span class="gt-tag-sm">\${showToast ? 'Reused' : 'Open'}</span></div>
        <div class="gt-tab-row"><span><i class="gt-dot-open"></i>PyTorch Tensor Docs</span><span class="gt-tag-sm">\${showToast ? 'Reused' : 'Open'}</span></div>
        <div class="gt-tab-row"><span><i class="\${showToast ? 'gt-dot-open' : 'gt-dot-saved'}"></i>HuggingFace Transformers</span><span class="gt-tag-sm">\${showToast ? 'Restored' : 'Saved'}</span></div>
        <div class="gt-tab-row"><span><i class="\${showToast ? 'gt-dot-open' : 'gt-dot-saved'}"></i>scikit-learn Linear</span><span class="gt-tag-sm">\${showToast ? 'Restored' : 'Saved'}</span></div>
        <div class="gt-tab-row"><span><i class="\${showToast ? 'gt-dot-open' : 'gt-dot-saved'}"></i>Kaggle Tabular Dataset</span><span class="gt-tag-sm">\${showToast ? 'Restored' : 'Saved'}</span></div>
      </div>
    \`;
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * clamp01(t);
  const ease = (t) => {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  let lastStateKey = '';

  window.renderAt = function(t) {
    const cursor = document.getElementById('cursor');
    const captionBar = document.getElementById('captionBar');
    const omniUrl = document.getElementById('omniUrl');
    const webpage = document.getElementById('webpage');
    const sidePanel = document.getElementById('sidePanel');
    const spWrap = document.getElementById('spWrap');
    const ghostIcon = document.getElementById('ghostToolbarIcon');
    const tabEls = Array.from(document.querySelectorAll('.chrome-tab'));

    // Determine active tab & scene state
    let activeIdx = 0;
    let sceneMode = 'chaos';
    let panelOpenFrac = 0;

    if (t < 7.0) {
      // Scene 1 (0-7s): Crowded switching between Python (0), AI (2), Web (6), Python (4)
      captionBar.textContent = 'Too many tabs. Too many tasks. Where did I leave off?';
      if (t < 1.8) activeIdx = 0;
      else if (t < 3.8) activeIdx = 2;
      else if (t < 5.5) activeIdx = 6;
      else activeIdx = 4;

      if (t < 1.8) {
        const k = ease(t / 1.8);
        cursor.style.left = lerp(105, 240, k) + 'px';
        cursor.style.top = '52px';
      } else if (t < 3.8) {
        const k = ease((t - 1.8) / 2.0);
        cursor.style.left = lerp(240, 520, k) + 'px';
        cursor.style.top = '52px';
      } else if (t < 5.5) {
        const k = ease((t - 3.8) / 1.7);
        cursor.style.left = lerp(520, 380, k) + 'px';
        cursor.style.top = '52px';
      } else {
        const k = ease((t - 5.5) / 1.5);
        cursor.style.left = lerp(380, 1790, k) + 'px';
        cursor.style.top = lerp(52, 92, k) + 'px';
      }
      panelOpenFrac = 0;
      ghostIcon.classList.remove('active');
    } else if (t < 15.0) {
      // Scene 2 (7-15s): Switch tabs briefly, click Ghost Tab icon -> Side Panel opens with 3 detected activities
      captionBar.textContent = "Ghost Tab understands what you're working on.";
      activeIdx = t < 8.6 ? 5 : 2;
      if (t < 8.6) {
        cursor.style.left = '1798px';
        cursor.style.top = '94px';
        panelOpenFrac = 0;
        ghostIcon.classList.remove('active');
      } else {
        panelOpenFrac = ease((t - 8.6) / 0.8);
        ghostIcon.classList.add('active');
        const k = ease((t - 10.0) / 2.5);
        cursor.style.left = lerp(1798, 1620, k) + 'px';
        cursor.style.top = lerp(94, 430, k) + 'px';
      }
      sceneMode = 'detected';
    } else if (t < 22.0) {
      // Scene 3 (15-22s): Click AI Research -> show Purpose, Notes, Progress, Next Action
      captionBar.textContent = 'It remembers your work, not just your tabs.';
      activeIdx = 2;
      panelOpenFrac = 1;
      ghostIcon.classList.add('active');
      sceneMode = t < 15.8 ? 'detected' : 'details';
      const k = ease((t - 16.0) / 2.2);
      cursor.style.left = lerp(1620, 1525, k) + 'px';
      cursor.style.top = lerp(430, 218, k) + 'px';
    } else if (t < 27.0) {
      // Scene 4 (22-27s): Click "Resume Activity" -> restore & reuse tabs
      captionBar.textContent = 'Pick up right where you left off.';
      activeIdx = t < 23.0 ? 0 : 2;
      panelOpenFrac = 1;
      ghostIcon.classList.add('active');
      const pressed = t >= 22.7 && t < 23.1;
      const resumed = t >= 23.0;
      sceneMode = resumed ? 'resumed_details' : (pressed ? 'pressed_details' : 'details');
      cursor.style.left = '1525px';
      cursor.style.top = '218px';
    } else {
      // Scene 5 (27-30s): Clean Chrome window with Ghost Tab side panel open
      captionBar.textContent = 'Ghost Tab — Your browser remembers what you were doing.';
      activeIdx = 2;
      panelOpenFrac = 1;
      ghostIcon.classList.add('active');
      sceneMode = 'final_clean';
      const k = ease((t - 27.0) / 1.0);
      cursor.style.left = lerp(1525, 1320, k) + 'px';
      cursor.style.top = lerp(218, 520, k) + 'px';
    }

    // Apply tab bar states
    const activeTab = TABS[activeIdx];
    omniUrl.textContent = activeTab.u;

    const showOnlyCleanTabs = sceneMode === 'resumed_details' || sceneMode === 'final_clean';
    tabEls.forEach((el, idx) => {
      const grp = el.dataset.group;
      if (showOnlyCleanTabs) {
        // Show organized AI Research tabs prominently, keep others compact
        el.style.display = (grp === 'ai' || grp === 'py' || grp === 'web') ? 'flex' : 'none';
        el.className = 'chrome-tab' + (idx === activeIdx ? ' active' : '') + (grp === 'ai' ? ' grouped-ai' : '');
      } else {
        el.style.display = 'flex';
        el.className = 'chrome-tab' + (idx === activeIdx ? ' active' : '');
      }
    });

    sidePanel.style.width = (440 * panelOpenFrac) + 'px';
    sidePanel.style.opacity = String(panelOpenFrac);

    const stateKey = activeTab.g + '|' + sceneMode;
    if (stateKey !== lastStateKey) {
      lastStateKey = stateKey;
      webpage.innerHTML = renderWebpage(activeTab.g);
      if (sceneMode === 'detected') {
        spWrap.innerHTML = renderDashboardPanel(true, false);
      } else if (sceneMode === 'details') {
        spWrap.innerHTML = renderDetailsPanel(false, false);
      } else if (sceneMode === 'pressed_details') {
        spWrap.innerHTML = renderDetailsPanel(true, false);
      } else if (sceneMode === 'resumed_details') {
        spWrap.innerHTML = renderDetailsPanel(false, true);
      } else if (sceneMode === 'final_clean') {
        spWrap.innerHTML = renderDashboardPanel(false, true);
      }
    }
  };

  window.renderAt(0);
</script>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const ffmpeg = getFfmpegPath();
  const htmlPath = path.join(TMP_DIR, 'demo_light.html');
  const wavPath = path.join(TMP_DIR, 'audio.wav');
  const outMp4 = path.join(MEDIA_DIR, 'ghost_tab_demo_30s.mp4');

  fs.writeFileSync(htmlPath, buildLightChromeHtml(), 'utf8');
  console.log('Generating gentle light-mode ambient audio track...');
  generateCalmAudioWav(wavPath, DURATION_SEC);

  const launchOpts = {
    headless: true,
    args: ['--no-first-run', '--no-default-browser-check']
  };
  if (fs.existsSync(CHROME_PATH)) {
    launchOpts.executablePath = CHROME_PATH;
  }

  console.log(`Rendering ${TOTAL_FRAMES} light-mode 1080p frames (${FPS} fps, ${DURATION_SEC}s)...`);
  const browser = await chromium.launch(launchOpts);

  const ff = spawn(
    ffmpeg,
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', '-',
      '-i', wavPath,
      '-t', String(DURATION_SEC),
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-movflags', '+faststart',
      '-shortest',
      outMp4
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );

  const ffExit = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();
    await page.goto(`file://${htmlPath.replace(/\\/g, '/')}`);

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const t = i / FPS;
      await page.evaluate((sec) => window.renderAt(sec), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if ((i + 1) % 144 === 0) {
        console.log(`Rendered ${i + 1}/${TOTAL_FRAMES} frames (${((i + 1) / FPS).toFixed(0)}s)...`);
      }
    }
    ff.stdin.end();
    await context.close();
  } finally {
    await browser.close();
  }

  await ffExit;

  // Extract 5 verification frames (one from each requested scene)
  const checkPoints = ['00:00:03', '00:00:11', '00:00:18', '00:00:24', '00:00:28'];
  checkPoints.forEach((ts, idx) => {
    const frameOut = path.join(TMP_DIR, `scene_${idx + 1}.png`);
    execFileSync(ffmpeg, ['-y', '-ss', ts, '-i', outMp4, '-frames:v', '1', frameOut], {
      stdio: 'ignore'
    });
  });

  const stat = fs.statSync(outMp4);
  console.log(`SUCCESS: Created ${outMp4} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error('Video generation failed:', err);
  process.exit(1);
});
