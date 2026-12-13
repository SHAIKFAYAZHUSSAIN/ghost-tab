/**
 * Generates a deterministic 30.0-second 1080p MP4 explainer video for Ghost Tab:
 * "The Problem (Tab Chaos & Amnesia) -> Ghost Graph -> Activity Memory -> Instant Resumption"
 * Uses Chromium/Playwright deterministic frame rendering (24 fps x 30s = 720 frames)
 * piped directly into imageio-ffmpeg's H.264 encoder + synthesized ambient stereo WAV track.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const MEDIA_DIR = path.join(ROOT, 'media');
const TMP_DIR = path.join(MEDIA_DIR, '.tmp_video');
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

function generateAmbientAudioWav(wavPath, durationSec = 30.0) {
  const pyScript = `
import math, struct, wave

sr = 44100
dur = ${durationSec}
n_samples = int(sr * dur)

chords = [
    (0.0, 8.0, [130.81, 196.00, 233.08, 293.66, 392.00]),
    (8.0, 16.5, [103.83, 155.56, 196.00, 246.94, 311.13]),
    (16.5, 23.5, [155.56, 233.08, 293.66, 349.23, 466.16]),
    (23.5, 30.0, [116.54, 174.61, 233.08, 293.66, 349.23]),
]

chimes = [
    (8.2, 660.0),
    (10.5, 784.0),
    (17.0, 880.0),
    (18.2, 987.77),
    (24.8, 1046.5),
    (26.0, 1318.5),
]

frames = bytearray()
for i in range(n_samples):
    t = i / sr
    env_master = min(1.0, t / 0.8) * min(1.0, max(0.0, (dur - t) / 1.2))
    val = 0.0
    for start, end, freqs in chords:
        if start - 0.5 <= t <= end + 0.5:
            fade_in = min(1.0, max(0.0, (t - (start - 0.5)) / 1.0))
            fade_out = min(1.0, max(0.0, ((end + 0.5) - t) / 1.0))
            c_env = fade_in * fade_out
            for idx, f in enumerate(freqs):
                detune = 1.0 + (idx - 2) * 0.0012
                val += math.sin(2.0 * math.pi * f * detune * t) * (0.045 / (1 + idx * 0.2)) * c_env

    if t >= 8.0:
        beat = (t - 8.0) % 0.75
        pulse = math.exp(-beat * 9.0) * 0.025
        val += math.sin(2.0 * math.pi * 110.0 * t) * pulse

    for c_t, c_freq in chimes:
        if c_t <= t <= c_t + 0.45:
            dt = t - c_t
            ch_env = math.exp(-dt * 11.0) * (1.0 - math.exp(-dt * 120.0))
            val += math.sin(2.0 * math.pi * c_freq * t) * 0.11 * ch_env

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

function buildStoryboardHtml() {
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
    background: #0b0f17;
    color: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
    position: relative;
  }

  .bg-glow {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(circle at 22% 28%, rgba(99, 102, 241, 0.16), transparent 48%),
      radial-gradient(circle at 78% 72%, rgba(45, 212, 191, 0.12), transparent 50%);
  }

  .stage {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 56px 72px;
  }

  .caption-bar {
    position: absolute;
    top: 42px;
    left: 72px;
    right: 72px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 30;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 18px;
    border-radius: 999px;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    background: rgba(239, 68, 68, 0.16);
    color: #fca5a5;
    border: 1px solid rgba(239, 68, 68, 0.35);
  }
  .pill.solution {
    background: rgba(99, 102, 241, 0.2);
    color: #c7d2fe;
    border-color: rgba(129, 140, 248, 0.45);
  }
  .pill.resume {
    background: rgba(16, 185, 129, 0.18);
    color: #6ee7b7;
    border-color: rgba(52, 211, 153, 0.45);
  }

  .headline {
    font-size: 36px;
    font-weight: 750;
    letter-spacing: -0.025em;
    color: #f8fafc;
    text-align: right;
  }
  .headline span { color: #818cf8; }

  .browser-shell {
    width: 1720px;
    height: 760px;
    margin-top: 64px;
    background: #111827;
    border: 1px solid #263147;
    border-radius: 22px;
    box-shadow: 0 36px 90px rgba(0,0,0,0.55);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }

  .tab-strip {
    height: 58px;
    background: #0f1623;
    border-bottom: 1px solid #243044;
    display: flex;
    align-items: center;
    padding: 0 18px;
    gap: 8px;
    overflow: hidden;
  }

  .traffic { display: flex; gap: 8px; margin-right: 12px; flex-shrink: 0; }
  .traffic i { width: 13px; height: 13px; border-radius: 50%; display: block; background: #334155; }
  .chrome-tabs { display: flex; gap: 6px; flex: 1; overflow: hidden; }

  .ctab {
    padding: 8px 13px;
    border-radius: 10px 10px 0 0;
    background: #1a2234;
    color: #94a3b8;
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
    border: 1px solid #243044;
    border-bottom: none;
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .ctab.hot {
    background: #27324a;
    color: #f8fafc;
    border-color: #ef4444;
    box-shadow: 0 0 18px rgba(239,68,68,0.28);
  }
  .ctab.py { border-top: 3px solid #6366f1; color: #e0e7ff; }
  .ctab.os { border-top: 3px solid #14b8a6; color: #ccfbf1; }
  .ctab.ml { border-top: 3px solid #f59e0b; color: #fef3c7; }
  .ctab.dim { opacity: 0.32; }
  .ctab.focus-ml { box-shadow: 0 0 22px rgba(245, 158, 11, 0.55); opacity: 1 !important; }

  .browser-body { flex: 1; display: flex; position: relative; overflow: hidden; }
  .web-canvas { flex: 1; padding: 46px 54px; display: flex; flex-direction: column; justify-content: center; position: relative; }

  .chaos-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
  .chaos-card {
    background: rgba(30, 41, 59, 0.72);
    border: 1px solid #2d3b55;
    border-radius: 14px;
    padding: 20px 22px;
  }
  .chaos-card.alert { border-color: rgba(239, 68, 68, 0.65); }
  .chaos-domain { font-size: 13px; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; }
  .chaos-title { font-size: 19px; font-weight: 650; margin-top: 6px; color: #e2e8f0; }
  .chaos-q { font-size: 15px; color: #fca5a5; margin-top: 10px; font-weight: 600; }

  .graph-stage {
    position: absolute;
    inset: 0;
    padding: 36px 46px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    opacity: 0;
  }

  .formula-box {
    align-self: flex-start;
    background: rgba(19, 25, 38, 0.94);
    border: 1px solid #3730a3;
    border-radius: 14px;
    padding: 16px 24px;
    box-shadow: 0 12px 32px rgba(67, 56, 202, 0.25);
  }
  .formula-title { font-size: 14px; color: #a5b4fc; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; }
  .formula-eq { font-size: 28px; font-weight: 750; margin-top: 4px; color: #ffffff; font-family: ui-monospace, SFMono-Regular, monospace; }
  .formula-sub { font-size: 15px; color: #94a3b8; margin-top: 6px; }

  .side-panel {
    width: 0px;
    opacity: 0;
    background: #131926;
    border-left: 1px solid #243044;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    flex-shrink: 0;
  }
  .sp-inner { width: 540px; padding: 24px; display: flex; flex-direction: column; }

  .sp-header {
    display: flex; align-items: center; justify-content: space-between;
    padding-bottom: 14px; border-bottom: 1px solid #243044;
  }
  .sp-brand { display: flex; align-items: center; gap: 10px; }
  .sp-logo {
    width: 32px; height: 32px; border-radius: 9px;
    background: linear-gradient(135deg, #4338ca, #6366f1);
    display: flex; align-items: center; justify-content: center;
    font-weight: 800; font-size: 16px; color: #fff;
  }
  .sp-title { font-size: 22px; font-weight: 750; }
  .sp-obs {
    padding: 4px 12px; border-radius: 999px; font-size: 13px; font-weight: 700;
    background: rgba(45, 212, 191, 0.14); color: #2dd4bf;
  }
  .sp-section-lbl {
    font-size: 13px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase;
    color: #94a3b8; margin: 18px 0 10px;
  }
  .sp-card {
    background: #1b2434;
    border: 1px solid #2d3b55;
    border-radius: 14px;
    padding: 16px;
    margin-bottom: 12px;
  }
  .sp-card.highlight {
    border-color: #818cf8;
    background: linear-gradient(180deg, rgba(99, 102, 241, 0.18), #1b2434 65%);
    box-shadow: 0 0 28px rgba(99, 102, 241, 0.25);
  }
  .sp-card-top { display: flex; justify-content: space-between; align-items: center; }
  .sp-card-name { font-size: 18px; font-weight: 700; color: #f8fafc; }
  .sp-badge {
    font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px;
    background: rgba(45, 212, 191, 0.14); color: #2dd4bf;
  }
  .sp-meta { font-size: 13.5px; color: #94a3b8; margin-top: 5px; }
  .sp-mem {
    margin-top: 12px; padding: 12px; border-radius: 10px; background: #111827;
    border: 1px solid #243044; font-size: 14px; display: flex; flex-direction: column; gap: 6px;
  }
  .sp-mem b { color: #a5b4fc; }
  .sp-btn {
    margin-top: 12px; display: inline-flex; align-items: center; gap: 8px;
    padding: 10px 18px; border-radius: 10px; background: #4f46e5;
    color: #fff; font-size: 15px; font-weight: 700; border: none;
  }
  .sp-btn.clicked { background: #10b981; transform: scale(0.96); }

  .toast {
    position: absolute;
    bottom: 34px;
    left: 50%;
    transform: translate(-50%, 24px);
    opacity: 0;
    background: #10b981;
    color: #052e16;
    font-size: 20px;
    font-weight: 800;
    padding: 14px 28px;
    border-radius: 14px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.45);
    z-index: 40;
  }

  .cursor { position: absolute; width: 28px; height: 28px; z-index: 50; pointer-events: none; }

  .end-card {
    position: absolute;
    inset: 0;
    background-color: #0b0f17;
    background-image: radial-gradient(circle at 50% 45%, rgba(79, 70, 229, 0.28), #0b0f17 68%);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    opacity: 0;
    z-index: 60;
  }
  .end-logo {
    width: 96px; height: 96px; border-radius: 26px;
    background: linear-gradient(135deg, #4338ca, #6366f1);
    display: flex; align-items: center; justify-content: center;
    font-size: 46px; font-weight: 800; color: #fff;
    box-shadow: 0 24px 60px rgba(79, 70, 229, 0.45);
  }
  .end-title { font-size: 64px; font-weight: 800; letter-spacing: -0.03em; }
  .end-sub { font-size: 28px; color: #c7d2fe; font-weight: 500; }
  .end-tags { font-size: 19px; color: #94a3b8; letter-spacing: 0.06em; text-transform: uppercase; margin-top: 8px; }

  .subtitle-bar {
    position: absolute;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid #334155;
    padding: 12px 28px;
    border-radius: 12px;
    font-size: 22px;
    font-weight: 600;
    color: #f1f5f9;
    z-index: 35;
    white-space: nowrap;
  }
</style>
</head>
<body>
  <div class="bg-glow"></div>

  <div class="stage">
    <div class="caption-bar">
      <div id="pill" class="pill">The Problem · Tab Amnesia</div>
      <div id="headline" class="headline">4 simultaneous tasks. <span>1 messy window.</span></div>
    </div>

    <div id="browser" class="browser-shell">
      <div class="tab-strip">
        <div class="traffic"><i></i><i></i><i></i></div>
        <div class="chrome-tabs" id="tabStrip">
          <div class="ctab hot" data-g="py">Python Classes Docs</div>
          <div class="ctab" data-g="os">CS401 Deadlock Lab</div>
          <div class="ctab" data-g="hub">Inbox (14) - Gmail</div>
          <div class="ctab" data-g="ml">arXiv Calibration</div>
          <div class="ctab" data-g="py">StackOverflow super()</div>
          <div class="ctab" data-g="os">POSIX Mutex in C</div>
          <div class="ctab" data-g="ml">scikit-learn Linear</div>
          <div class="ctab" data-g="py">RealPython OOP</div>
          <div class="ctab" data-g="noise">Weather Forecast</div>
          <div class="ctab" data-g="ml">GitHub ML Repo</div>
        </div>
      </div>

      <div class="browser-body">
        <div class="web-canvas">
          <div id="chaosGrid" class="chaos-grid">
            <div class="chaos-card alert">
              <div class="chaos-domain">docs.python.org</div>
              <div class="chaos-title">9. Classes — Python 3.13</div>
              <div class="chaos-q">Why did I open this 2 days ago?</div>
            </div>
            <div class="chaos-card">
              <div class="chaos-domain">canvas.university.edu</div>
              <div class="chaos-title">CS401 Lab 3: POSIX Threads</div>
              <div class="chaos-q">Which tabs belong to this assignment?</div>
            </div>
            <div class="chaos-card alert">
              <div class="chaos-domain">scikit-learn.org</div>
              <div class="chaos-title">1.1. Linear Models Docs</div>
              <div class="chaos-q">What was my next step here?</div>
            </div>
            <div class="chaos-card">
              <div class="chaos-domain">github.com</div>
              <div class="chaos-title">ml-lab/tabular-calibration</div>
              <div class="chaos-q">Same domain, completely different task</div>
            </div>
            <div class="chaos-card">
              <div class="chaos-domain">mail.google.com</div>
              <div class="chaos-title">Inbox (14) — Interruptions</div>
              <div class="chaos-q">Context lost every switch</div>
            </div>
            <div class="chaos-card alert">
              <div class="chaos-domain">stackoverflow.com</div>
              <div class="chaos-title">POSIX mutex deadlock in C</div>
              <div class="chaos-q">Unfinished work buried in clutter</div>
            </div>
          </div>

          <div id="graphStage" class="graph-stage">
            <div class="formula-box">
              <div class="formula-title">Ghost Graph Engine · Local Manifest V3</div>
              <div class="formula-eq">S(i,j) = 0.50 B + 0.20 T + 0.30 M</div>
              <div class="formula-sub">Behavioural switches · Cross-session time · Local title/path semantics · Hub filtering</div>
            </div>

            <svg width="1020" height="440" viewBox="0 0 1020 440">
              <g id="gPy">
                <rect x="20" y="30" width="300" height="275" rx="18" fill="rgba(99,102,241,0.10)" stroke="#6366f1" stroke-width="2" stroke-dasharray="6 4"/>
                <text x="40" y="65" fill="#a5b4fc" font-size="15" font-weight="700">ACTIVITY 1 · PYTHON LEARNING</text>
                <line x1="170" y1="125" x2="95" y2="232" stroke="#818cf8" stroke-width="4"/>
                <line x1="170" y1="125" x2="245" y2="232" stroke="#818cf8" stroke-width="4"/>
                <line x1="95" y1="232" x2="245" y2="232" stroke="#818cf8" stroke-width="3"/>
                <circle cx="170" cy="125" r="42" fill="#4338ca" stroke="#c7d2fe" stroke-width="2"/>
                <text x="170" y="130" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">Python Docs</text>
                <circle cx="95" cy="232" r="40" fill="#4338ca" stroke="#c7d2fe" stroke-width="2"/>
                <text x="95" y="237" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">RealPython</text>
                <circle cx="245" cy="232" r="40" fill="#4338ca" stroke="#c7d2fe" stroke-width="2"/>
                <text x="245" y="237" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">SO super()</text>
              </g>

              <g id="gOs">
                <rect x="355" y="30" width="300" height="275" rx="18" fill="rgba(20,184,166,0.10)" stroke="#14b8a6" stroke-width="2" stroke-dasharray="6 4"/>
                <text x="375" y="65" fill="#5eead4" font-size="15" font-weight="700">ACTIVITY 2 · OS ASSIGNMENT</text>
                <line x1="505" y1="125" x2="430" y2="232" stroke="#2dd4bf" stroke-width="4"/>
                <line x1="505" y1="125" x2="580" y2="232" stroke="#2dd4bf" stroke-width="4"/>
                <line x1="430" y1="232" x2="580" y2="232" stroke="#2dd4bf" stroke-width="3"/>
                <circle cx="505" cy="125" r="42" fill="#0f766e" stroke="#99f6e4" stroke-width="2"/>
                <text x="505" y="130" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">CS401 Lab</text>
                <circle cx="430" cy="232" r="40" fill="#0f766e" stroke="#99f6e4" stroke-width="2"/>
                <text x="430" y="237" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">Deadlock</text>
                <circle cx="580" cy="232" r="40" fill="#0f766e" stroke="#99f6e4" stroke-width="2"/>
                <text x="580" y="237" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">POSIX C</text>
              </g>

              <g id="gMl">
                <rect x="690" y="30" width="300" height="275" rx="18" fill="rgba(245,158,11,0.10)" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/>
                <text x="710" y="65" fill="#fcd34d" font-size="15" font-weight="700">ACTIVITY 3 · ML RESEARCH</text>
                <line x1="840" y1="125" x2="765" y2="232" stroke="#fbbf24" stroke-width="4"/>
                <line x1="840" y1="125" x2="915" y2="232" stroke="#fbbf24" stroke-width="4"/>
                <line x1="765" y1="232" x2="915" y2="232" stroke="#fbbf24" stroke-width="3"/>
                <circle cx="840" cy="125" r="42" fill="#b45309" stroke="#fde68a" stroke-width="2"/>
                <text x="840" y="130" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">arXiv Paper</text>
                <circle cx="765" cy="232" r="40" fill="#b45309" stroke="#fde68a" stroke-width="2"/>
                <text x="765" y="237" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">sklearn</text>
                <circle cx="915" cy="232" r="40" fill="#b45309" stroke="#fde68a" stroke-width="2"/>
                <text x="915" y="237" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">ML GitHub</text>
              </g>

              <g opacity="0.85">
                <rect x="220" y="340" width="570" height="52" rx="12" fill="#1e293b" stroke="#475569"/>
                <text x="505" y="372" text-anchor="middle" fill="#cbd5e1" font-size="15" font-weight="600">
                  Interruptive Hubs (Gmail) &amp; Orphan Tabs Filtered Out -&gt; Unassigned
                </text>
              </g>
            </svg>
          </div>
        </div>

        <aside id="sidePanel" class="side-panel">
          <div class="sp-inner">
            <div class="sp-header">
              <div class="sp-brand">
                <div class="sp-logo">G</div>
                <div>
                  <div class="sp-title">Ghost Tab</div>
                  <div style="font-size:12px;color:#94a3b8;">Your browser remembers where you left off.</div>
                </div>
              </div>
              <span class="sp-obs">Observing</span>
            </div>

            <div class="sp-section-lbl" id="spSectionLbl">Suggested Activities (3)</div>

            <div class="sp-card highlight" id="mlCard">
              <div class="sp-card-top">
                <span class="sp-card-name">ML Research Project</span>
                <span class="sp-badge" id="mlBadge">89% confident</span>
              </div>
              <div class="sp-meta">3 tabs · arXiv, scikit-learn, GitHub</div>
              <div class="sp-mem" id="mlMemory" style="display:none;">
                <div><b>Purpose:</b> Benchmark tabular calibration</div>
                <div><b>Progress:</b> Reviewed linear models &amp; paper</div>
                <div><b>Next Action:</b> Run Ridge regression script</div>
              </div>
              <button class="sp-btn" id="spActionBtn">Accept Group</button>
            </div>

            <div class="sp-card">
              <div class="sp-card-top">
                <span class="sp-card-name">Python Learning</span>
                <span class="sp-badge">84% confident</span>
              </div>
              <div class="sp-meta">3 tabs · Docs, RealPython, StackOverflow</div>
            </div>

            <div class="sp-card">
              <div class="sp-card-top">
                <span class="sp-card-name">OS Lab Assignment</span>
                <span class="sp-badge">81% confident</span>
              </div>
              <div class="sp-meta">3 tabs · Canvas, Wikipedia, C Threads</div>
            </div>
          </div>
        </aside>

        <div id="toast" class="toast">Resumed: 1 reused, 2 restored — 0 duplicates</div>
      </div>
    </div>

    <div id="subtitle" class="subtitle-bar">Dozens of mixed tabs make you forget why you opened them.</div>
  </div>

  <svg id="cursor" class="cursor" viewBox="0 0 24 24" style="left: 360px; top: 155px;">
    <path d="M4 2L20 11L12 13.5L9.5 21L4 2Z" fill="#ffffff" stroke="#0f172a" stroke-width="1.8"/>
  </svg>

  <div id="endCard" class="end-card">
    <div class="end-logo">G</div>
    <div class="end-title">Ghost Tab</div>
    <div class="end-sub">Your browser remembers where you left off.</div>
    <div class="end-tags">Local-First · Manifest V3 · Zero Cloud Tracking · Open Source</div>
  </div>

<script>
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * clamp01(t);
  const ease = (t) => {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  window.renderAt = function(t) {
    const cursor = document.getElementById('cursor');
    const pill = document.getElementById('pill');
    const headline = document.getElementById('headline');
    const subtitle = document.getElementById('subtitle');
    const chaosGrid = document.getElementById('chaosGrid');
    const graphStage = document.getElementById('graphStage');
    const sidePanel = document.getElementById('sidePanel');
    const spSectionLbl = document.getElementById('spSectionLbl');
    const mlBadge = document.getElementById('mlBadge');
    const mlMemory = document.getElementById('mlMemory');
    const spActionBtn = document.getElementById('spActionBtn');
    const toast = document.getElementById('toast');
    const endCard = document.getElementById('endCard');
    const tabs = Array.from(document.querySelectorAll('.ctab'));
    const gPy = document.getElementById('gPy');
    const gOs = document.getElementById('gOs');
    const gMl = document.getElementById('gMl');

    // Cursor keyframes
    let cx = 360, cy = 155;
    if (t < 2.5) {
      const k = ease(t / 2.5);
      cx = lerp(360, 760, k); cy = 155;
    } else if (t < 5.0) {
      const k = ease((t - 2.5) / 2.5);
      cx = lerp(760, 1140, k); cy = 155;
    } else if (t < 8.0) {
      const k = ease((t - 5.0) / 2.0);
      cx = lerp(1140, 560, k); cy = lerp(155, 450, k);
    } else if (t < 16.5) {
      const k = ease((t - 8.5) / 2.5);
      cx = lerp(560, 1440, k); cy = lerp(450, 480, k);
    } else if (t < 23.5) {
      const k = ease((t - 16.5) / 1.5);
      cx = 1440; cy = lerp(480, 585, k);
    } else {
      cx = 1440; cy = 585;
    }
    cursor.style.left = cx + 'px';
    cursor.style.top = cy + 'px';

    // Beat 1 (0..8s): Problem
    if (t < 8.0) {
      pill.className = 'pill';
      pill.textContent = 'The Problem · Tab Amnesia';
      headline.innerHTML = '4 simultaneous tasks. <span>1 messy window.</span>';
      subtitle.textContent = t < 4.5
        ? 'Dozens of mixed tabs make you forget why you opened them.'
        : 'Days later, context is gone—leaving unfinished work abandoned.';
      const hotIdx = t < 2.5 ? 0 : t < 5.0 ? 3 : 6;
      tabs.forEach((tab, i) => {
        tab.className = 'ctab' + (i === hotIdx ? ' hot' : '');
      });
      chaosGrid.style.opacity = '1';
      graphStage.style.opacity = '0';
      sidePanel.style.width = '0px';
      sidePanel.style.opacity = '0';
      mlMemory.style.display = 'none';
      toast.style.opacity = '0';
      endCard.style.opacity = '0';
      subtitle.style.display = 'block';
      return;
    }

    // Beat 2 (8..16.5s): Ghost Graph & Side Panel
    const openProg = ease((t - 8.0) / 1.0);
    sidePanel.style.width = (540 * openProg) + 'px';
    sidePanel.style.opacity = String(openProg);
    chaosGrid.style.opacity = String(1 - ease((t - 8.0) / 0.6));
    graphStage.style.opacity = String(ease((t - 8.4) / 0.8));

    gPy.style.opacity = String(ease((t - 8.8) / 0.7));
    gOs.style.opacity = String(ease((t - 9.4) / 0.7));
    gMl.style.opacity = String(ease((t - 10.0) / 0.7));

    if (t < 16.5) {
      pill.className = 'pill solution';
      pill.textContent = 'The Solution · Ghost Graph';
      headline.innerHTML = 'Automatic activity clustering. <span>100% local.</span>';
      subtitle.textContent = 'Ghost Tab analyzes switching behaviour, timing & titles to detect real activities.';
      tabs.forEach((tab) => {
        const g = tab.dataset.g;
        tab.className = 'ctab ' + (g === 'py' || g === 'os' || g === 'ml' ? g : 'dim');
      });
      spSectionLbl.textContent = 'Suggested Activities (3)';
      mlBadge.textContent = '89% confident';
      mlMemory.style.display = 'none';
      spActionBtn.textContent = 'Accept Group';
      spActionBtn.className = 'sp-btn';
      toast.style.opacity = '0';
      endCard.style.opacity = '0';
      subtitle.style.display = 'block';
      return;
    }

    // Beat 3 (16.5..23.5s): Activity Memory
    if (t < 23.5) {
      pill.className = 'pill solution';
      pill.textContent = 'Activity Memory · Your Context';
      headline.innerHTML = 'Remember <span>why</span>, not just what.';
      subtitle.textContent = 'Capture explicit purpose, progress & next action—never invented automatically.';
      const clicked = t >= 17.0 && t < 17.4;
      spActionBtn.className = 'sp-btn' + (clicked ? ' clicked' : '');
      if (t >= 17.3) {
        spSectionLbl.textContent = 'Active Activities (1) · Suggested (2)';
        mlBadge.textContent = 'Active';
        mlMemory.style.display = 'flex';
        spActionBtn.textContent = 'Resume Activity';
      } else {
        spSectionLbl.textContent = 'Suggested Activities (3)';
        mlBadge.textContent = '89% confident';
        mlMemory.style.display = 'none';
        spActionBtn.textContent = 'Accept Group';
      }
      toast.style.opacity = '0';
      endCard.style.opacity = '0';
      subtitle.style.display = 'block';
      return;
    }

    // Beat 4 (23.5..30.0s): Instant Resumption & End Card
    pill.className = 'pill resume';
    pill.textContent = 'Instant Resumption';
    headline.innerHTML = 'One click. <span>Zero duplicate tabs.</span>';
    subtitle.textContent = 'Existing tabs are reused, missing tabs restored—right where you left off.';
    spSectionLbl.textContent = 'Active Activities (1)';
    mlBadge.textContent = 'Active';
    mlMemory.style.display = 'flex';
    spActionBtn.textContent = 'Resume Activity';
    spActionBtn.className = 'sp-btn' + (t >= 24.6 && t < 25.1 ? ' clicked' : '');

    if (t >= 24.8) {
      const tp = ease((t - 24.8) / 0.45);
      toast.style.opacity = String(tp);
      toast.style.transform = \`translate(-50%, \${lerp(24, 0, tp)}px)\`;
      tabs.forEach((tab) => {
        const g = tab.dataset.g;
        tab.className = 'ctab ' + (g === 'ml' ? 'ml focus-ml' : 'dim');
      });
    } else {
      toast.style.opacity = '0';
    }

    if (t >= 27.0) {
      const ep = ease((t - 27.0) / 0.9);
      endCard.style.opacity = String(ep);
      subtitle.style.display = 'none';
    } else {
      endCard.style.opacity = '0';
      subtitle.style.display = 'block';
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
  const htmlPath = path.join(TMP_DIR, 'storyboard.html');
  const wavPath = path.join(TMP_DIR, 'audio.wav');
  const outMp4 = path.join(MEDIA_DIR, 'ghost_tab_explainer_30s.mp4');

  fs.writeFileSync(htmlPath, buildStoryboardHtml(), 'utf8');
  console.log('Generating ambient synth + UI chime audio track...');
  generateAmbientAudioWav(wavPath, DURATION_SEC);

  const launchOpts = {
    headless: true,
    args: ['--no-first-run', '--no-default-browser-check']
  };
  if (fs.existsSync(CHROME_PATH)) {
    launchOpts.executablePath = CHROME_PATH;
  }

  console.log(`Rendering ${TOTAL_FRAMES} deterministic 1080p frames (${FPS} fps, ${DURATION_SEC}s)...`);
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
      if ((i + 1) % 120 === 0) {
        console.log(`Rendered ${i + 1}/${TOTAL_FRAMES} frames (${((i + 1) / FPS).toFixed(0)}s)...`);
      }
    }
    ff.stdin.end();
    await context.close();
  } finally {
    await browser.close();
  }

  await ffExit;

  // Extract verification keyframes to visually inspect the rendered MP4
  const checkPoints = ['00:00:12', '00:00:25', '00:00:28'];
  checkPoints.forEach((ts, idx) => {
    const frameOut = path.join(TMP_DIR, `verify_${idx + 1}.png`);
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
