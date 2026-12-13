import React from 'react';
import {
  ShieldCheck,
  GitBranch,
  Play,
  Layers,
  Sparkles,
  CheckCircle2,
  Terminal,
  ExternalLink
} from 'lucide-react';
import MockGhostTabPanel from './MockGhostTabPanel.jsx';

export default function LandingApp() {
  return (
    <div className="lp-root">
      <nav className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <div className="lp-brand">
            <img src="/icons/icon48.png" alt="Ghost Tab icon" width={28} height={28} />
            <span>Ghost Tab</span>
          </div>
          <div className="lp-nav-links">
            <a href="#demo">Demo Video</a>
            <a href="#preview">Interactive UI</a>
            <a href="#benchmarks">Algorithm</a>
            <a href="#install">Install in Chrome</a>
            <a
              href="https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab"
              target="_blank"
              rel="noreferrer"
              className="lp-nav-gh"
            >
              <GitBranch size={14} /> GitHub
            </a>
          </div>
        </div>
      </nav>

      <header className="lp-hero">
        <div className="lp-container lp-hero-grid">
          <div className="lp-hero-copy">
            <div className="lp-pill-row">
              <span className="lp-pill">Chrome Manifest V3</span>
              <span className="lp-pill">100% Local-First</span>
              <span className="lp-pill">Zero Cloud AI</span>
            </div>
            <h1>
              Your browser remembers <span>what you were doing</span>, not just what you had open.
            </h1>
            <p className="lp-lead">
              Ghost Tab detects interleaved browsing activities inside a single Chrome window,
              lets you save your <strong>purpose, progress, and next action</strong>, and restores
              unfinished work without creating duplicate tabs.
            </p>
            <div className="lp-cta-row">
              <a href="#install" className="lp-btn lp-btn-primary">
                <Terminal size={16} /> Install Chrome Extension
              </a>
              <a href="#preview" className="lp-btn lp-btn-secondary">
                <Play size={16} /> Try Side Panel Live
              </a>
              <a
                href="https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab"
                target="_blank"
                rel="noreferrer"
                className="lp-btn lp-btn-ghost"
              >
                Source Code <ExternalLink size={14} />
              </a>
            </div>
          </div>

          <div className="lp-video-card" id="demo">
            <div className="lp-video-header">
              <span>30-Second Product Demo (Light Mode Chrome)</span>
              <span>1080p · MP4</span>
            </div>
            <video
              className="lp-video"
              src="/ghost_tab_demo_30s.mp4"
              controls
              playsInline
              preload="metadata"
            />
          </div>
        </div>
      </header>

      <section className="lp-section lp-section-alt" id="preview">
        <div className="lp-container lp-split">
          <div className="lp-split-text">
            <span className="lp-eyebrow">Interactive Preview</span>
            <h2>Experience the actual Ghost Tab Side Panel</h2>
            <p>
              Try the live React UI running right here in your browser (using local demo state—the
              real extension runs in Chrome&apos;s Side Panel backed by IndexedDB and Chrome Tabs API):
            </p>
            <ul className="lp-feature-list">
              <li>
                <Sparkles size={16} />
                <span>
                  Click <strong>Accept Group</strong> on the detected <em>Web Development</em> suggestion.
                </span>
              </li>
              <li>
                <Layers size={16} />
                <span>
                  Open <strong>AI Research</strong> to edit Purpose, Progress, Notes, and Next Action.
                </span>
              </li>
              <li>
                <CheckCircle2 size={16} />
                <span>
                  Click <strong>Resume Activity</strong> on <em>Python Learning</em> to see tab reuse and restoration.
                </span>
              </li>
              <li>
                <ShieldCheck size={16} />
                <span>
                  Open <strong>Settings</strong> to test observation pause, domain exclusions, and themes.
                </span>
              </li>
            </ul>
          </div>

          <div className="lp-split-demo">
            <MockGhostTabPanel />
          </div>
        </div>
      </section>

      <section className="lp-section" id="benchmarks">
        <div className="lp-container">
          <span className="lp-eyebrow">Ghost Graph Engine</span>
          <h2>How Ghost Tab separates interleaved activities</h2>
          <p className="lp-section-desc">
            Instead of naive domain grouping (which merges two separate GitHub or YouTube projects),
            Ghost Tab scores pairs using <code>S(i,j) = 0.50 B + 0.20 T + 0.30 M</code>, applies
            non-utility bridge-hub filtering and Louvain community detection, and expresses confidence
            before suggesting groups.
          </p>

          <div className="lp-table-wrap">
            <table className="lp-table">
              <thead>
                <tr>
                  <th>Benchmark Scenario &amp; Algorithm</th>
                  <th>Precision</th>
                  <th>Recall</th>
                  <th>F1 Score</th>
                  <th>ARI</th>
                  <th>Incorrect Grouping</th>
                  <th>Noise Absorbed</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Dense Multi-Day · V1 Time + Domain</td>
                  <td>0.2083</td>
                  <td>1.0000</td>
                  <td>0.3448</td>
                  <td>0.0000</td>
                  <td>0.8810</td>
                  <td>1.0000</td>
                </tr>
                <tr>
                  <td>Dense Multi-Day · V2 Behaviour Graph</td>
                  <td>1.0000</td>
                  <td>1.0000</td>
                  <td>1.0000</td>
                  <td>1.0000</td>
                  <td>0.4186</td>
                  <td>0.8000</td>
                </tr>
                <tr className="is-winner">
                  <td><strong>Dense Multi-Day · V3 Hybrid Ghost Graph</strong></td>
                  <td><strong>1.0000</strong></td>
                  <td><strong>1.0000</strong></td>
                  <td><strong>1.0000</strong></td>
                  <td><strong>1.0000</strong></td>
                  <td><strong>0.0000</strong></td>
                  <td><strong>0.0000</strong></td>
                </tr>
                <tr>
                  <td>Sparse Cold-Start · V2 Behaviour Graph</td>
                  <td>0.4167</td>
                  <td>0.5556</td>
                  <td>0.4762</td>
                  <td>0.2667</td>
                  <td>0.6154</td>
                  <td>0.5000</td>
                </tr>
                <tr className="is-winner">
                  <td><strong>Sparse Cold-Start · V3 Hybrid Ghost Graph</strong></td>
                  <td><strong>1.0000</strong></td>
                  <td><strong>0.7778</strong></td>
                  <td><strong>0.8750</strong></td>
                  <td><strong>0.8400</strong></td>
                  <td><strong>0.0000</strong></td>
                  <td><strong>0.0000</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="lp-section lp-section-alt" id="install">
        <div className="lp-container">
          <span className="lp-eyebrow">Quick Start</span>
          <h2>Install Ghost Tab in Google Chrome</h2>
          <div className="lp-steps-grid">
            <div className="lp-step-card">
              <div className="lp-step-num">1</div>
              <h3>Clone &amp; Build</h3>
              <pre className="lp-code">
{`git clone https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab.git
cd ghost-tab
npm install
npm run build`}
              </pre>
            </div>
            <div className="lp-step-card">
              <div className="lp-step-num">2</div>
              <h3>Load in Chrome</h3>
              <ol className="lp-step-list">
                <li>Open <code>chrome://extensions</code> in Google Chrome.</li>
                <li>Enable <strong>Developer mode</strong> (top-right toggle).</li>
                <li>Click <strong>Load unpacked</strong>.</li>
                <li>Select the generated <code>dist/</code> folder.</li>
              </ol>
            </div>
            <div className="lp-step-card">
              <div className="lp-step-num">3</div>
              <h3>Open Side Panel</h3>
              <p>
                Click the <strong>Ghost Tab</strong> icon in Chrome&apos;s toolbar to open the
                Side Panel. All observations, notes, and graph data remain 100% local in IndexedDB.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <span>Ghost Tab — Local-first browser activity memory &amp; resumption</span>
          <span>Permissions: tabs · storage · sidePanel · alarms (no history, no scraping)</span>
        </div>
      </footer>
    </div>
  );
}
