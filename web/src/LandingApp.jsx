import React, { useState } from 'react';
import {
  ShieldCheck,
  GitBranch,
  Play,
  Layers,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  Download,
  Mail,
  User,
  FolderArchive,
  Menu,
  X
} from 'lucide-react';
import MockGhostTabPanel from './MockGhostTabPanel.jsx';

const BENCHMARK_ROWS = [
  {
    scenario: 'Dense Multi-Day',
    method: 'V1 Time + Domain',
    precision: '0.2083',
    recall: '1.0000',
    f1: '0.3448',
    ari: '0.0000',
    incorrect: '0.8810',
    noise: '1.0000',
    winner: false
  },
  {
    scenario: 'Dense Multi-Day',
    method: 'V2 Behaviour Graph',
    precision: '1.0000',
    recall: '1.0000',
    f1: '1.0000',
    ari: '1.0000',
    incorrect: '0.4186',
    noise: '0.8000',
    winner: false
  },
  {
    scenario: 'Dense Multi-Day',
    method: 'V3 Hybrid Ghost Graph',
    precision: '1.0000',
    recall: '1.0000',
    f1: '1.0000',
    ari: '1.0000',
    incorrect: '0.0000',
    noise: '0.0000',
    winner: true
  },
  {
    scenario: 'Sparse Cold-Start',
    method: 'V2 Behaviour Graph',
    precision: '0.4167',
    recall: '0.5556',
    f1: '0.4762',
    ari: '0.2667',
    incorrect: '0.6154',
    noise: '0.5000',
    winner: false
  },
  {
    scenario: 'Sparse Cold-Start',
    method: 'V3 Hybrid Ghost Graph',
    precision: '1.0000',
    recall: '0.7778',
    f1: '0.8750',
    ari: '0.8400',
    incorrect: '0.0000',
    noise: '0.0000',
    winner: true
  }
];

export default function LandingApp() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="lp-root">
      <nav className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#" className="lp-brand" onClick={closeMenu}>
            <img src="/icons/icon48.png" alt="Ghost Tab icon" width={28} height={28} />
            <span>Ghost Tab</span>
          </a>

          <div className="lp-nav-links">
            <a href="#demo">Demo Video</a>
            <a href="#preview">Interactive UI</a>
            <a href="#benchmarks">Algorithm</a>
            <a href="#install">Download &amp; Setup</a>
            <a href="#contact">Contact</a>
            <a
              href="https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab"
              target="_blank"
              rel="noreferrer"
              className="lp-nav-gh"
            >
              <GitBranch size={14} /> GitHub
            </a>
          </div>

          <div className="lp-mobile-nav-actions">
            <a
              href="/ghost-tab-extension.zip"
              download="ghost-tab-extension.zip"
              className="lp-mobile-dl"
            >
              <Download size={14} /> ZIP
            </a>
            <button
              type="button"
              className="lp-menu-toggle"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lp-mobile-drawer">
            <a href="#demo" onClick={closeMenu}>Demo Video</a>
            <a href="#preview" onClick={closeMenu}>Interactive Side Panel</a>
            <a href="#benchmarks" onClick={closeMenu}>Ghost Graph Benchmarks</a>
            <a href="#install" onClick={closeMenu}>Download &amp; Setup Guide</a>
            <a href="#contact" onClick={closeMenu}>Contact Fayaz</a>
            <a
              href="https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab"
              target="_blank"
              rel="noreferrer"
              onClick={closeMenu}
            >
              <GitBranch size={15} /> View on GitHub
            </a>
          </div>
        )}
      </nav>

      <header className="lp-hero">
        <div className="lp-container">
          <div className="lp-creator-intro">
            <span className="lp-intro-avatar">F</span>
            <p className="lp-intro-text">
              &ldquo;Hi, I&apos;m Fayaz, I create, break, learn, and create again.&rdquo;
            </p>
          </div>

          <div className="lp-hero-grid">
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
                <a
                  href="/ghost-tab-extension.zip"
                  download="ghost-tab-extension.zip"
                  className="lp-btn lp-btn-primary"
                >
                  <Download size={16} /> Download Extension (.zip)
                </a>
                <a href="#install" className="lp-btn lp-btn-secondary">
                  <FolderArchive size={16} /> Setup Guide
                </a>
                <a href="#preview" className="lp-btn lp-btn-ghost">
                  <Play size={16} /> Try Side Panel Live
                </a>
              </div>
            </div>

            <div className="lp-video-card" id="demo">
              <div className="lp-video-header">
                <span>30-Second Product Demo</span>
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
            Instead of naive domain grouping (which merges two separate GitHub or YouTube videos),
            Ghost Tab scores pairs using <code>S(i,j) = 0.50 B + 0.20 T + 0.30 M</code>, applies
            non-utility bridge-hub filtering and Louvain community detection, and expresses confidence
            before suggesting groups.
          </p>

          {/* Desktop comparison table */}
          <div className="lp-table-wrap lp-desktop-only">
            <table className="lp-table">
              <thead>
                <tr>
                  <th>Scenario &amp; Algorithm</th>
                  <th>Precision</th>
                  <th>Recall</th>
                  <th>F1 Score</th>
                  <th>ARI</th>
                  <th>Incorrect Grouping</th>
                  <th>Noise Absorbed</th>
                </tr>
              </thead>
              <tbody>
                {BENCHMARK_ROWS.map((row) => (
                  <tr
                    key={`${row.scenario}-${row.method}`}
                    className={row.winner ? 'is-winner' : ''}
                  >
                    <td>
                      {row.winner ? (
                        <strong>{row.scenario} · {row.method}</strong>
                      ) : (
                        `${row.scenario} · ${row.method}`
                      )}
                    </td>
                    <td>{row.winner ? <strong>{row.precision}</strong> : row.precision}</td>
                    <td>{row.winner ? <strong>{row.recall}</strong> : row.recall}</td>
                    <td>{row.winner ? <strong>{row.f1}</strong> : row.f1}</td>
                    <td>{row.winner ? <strong>{row.ari}</strong> : row.ari}</td>
                    <td>{row.winner ? <strong>{row.incorrect}</strong> : row.incorrect}</td>
                    <td>{row.winner ? <strong>{row.noise}</strong> : row.noise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card breakdown (zero horizontal overflow) */}
          <div className="lp-bench-cards lp-mobile-only">
            {BENCHMARK_ROWS.map((row) => (
              <div
                key={`m-${row.scenario}-${row.method}`}
                className={`lp-bench-card ${row.winner ? 'is-winner' : ''}`}
              >
                <div className="lp-bench-head">
                  <span className="lp-bench-scenario">{row.scenario}</span>
                  {row.winner && <span className="lp-bench-tag">Selected</span>}
                </div>
                <div className="lp-bench-method">{row.method}</div>
                <div className="lp-bench-metrics">
                  <div><span>Precision</span><strong>{row.precision}</strong></div>
                  <div><span>Recall</span><strong>{row.recall}</strong></div>
                  <div><span>F1</span><strong>{row.f1}</strong></div>
                  <div><span>ARI</span><strong>{row.ari}</strong></div>
                  <div><span>Wrong Group</span><strong>{row.incorrect}</strong></div>
                  <div><span>Noise</span><strong>{row.noise}</strong></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-section-alt" id="install">
        <div className="lp-container">
          <span className="lp-eyebrow">Quick Start &amp; Manual ZIP Setup</span>
          <h2>Install and Use Ghost Tab in Minutes</h2>
          <p className="lp-section-desc">
            Install Ghost Tab directly from the ready-to-use <code>.zip</code> package
            (no coding tools needed), or build from source. <em>Note: Chrome extensions run on
            desktop Google Chrome; you can preview the UI above on mobile.</em>
          </p>

          <div className="lp-zip-banner">
            <div className="lp-zip-copy">
              <h3>Ready-to-Load Chrome Extension Bundle</h3>
              <p>
                Contains the compiled Manifest V3 extension (<code>manifest.json</code>, Side Panel UI,
                service worker, and icons). Extract it once and load into Chrome.
              </p>
            </div>
            <a
              href="/ghost-tab-extension.zip"
              download="ghost-tab-extension.zip"
              className="lp-btn lp-btn-primary"
            >
              <Download size={16} /> Download ghost-tab-extension.zip
            </a>
          </div>

          <div className="lp-steps-grid">
            <div className="lp-step-card">
              <div className="lp-step-num">1</div>
              <h3>Manual Install via ZIP (Easiest)</h3>
              <ol className="lp-step-list">
                <li>Click <strong>Download ghost-tab-extension.zip</strong> above.</li>
                <li>
                  Unzip (extract) it into a permanent folder (e.g.,{' '}
                  <code>Documents/ghost-tab-extension</code>). Keep this folder—Chrome reads from it.
                </li>
                <li>Open Chrome and go to <code>chrome://extensions</code>.</li>
                <li>Toggle <strong>Developer mode</strong> on (top-right).</li>
                <li>Click <strong>Load unpacked</strong> (top-left) and select the extracted folder.</li>
              </ol>
            </div>

            <div className="lp-step-card">
              <div className="lp-step-num">2</div>
              <h3>Quick Start from Source (Developers)</h3>
              <pre className="lp-code">
{`git clone https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab.git
cd ghost-tab
npm install
npm run build`}
              </pre>
              <p className="lp-step-note">
                Then open <code>chrome://extensions</code>, enable <strong>Developer mode</strong>,
                click <strong>Load unpacked</strong>, and select the generated <code>dist/</code> folder.
              </p>
            </div>

            <div className="lp-step-card">
              <div className="lp-step-num">3</div>
              <h3>How to Use After Installing</h3>
              <ol className="lp-step-list">
                <li>Pin and click the <strong>Ghost Tab</strong> icon (<code>G</code>) in Chrome&apos;s toolbar to open the Side Panel.</li>
                <li>Browse normally across tabs—Ghost Tab detects related groups locally and shows <strong>Suggested Activities</strong>.</li>
                <li>Click <strong>Accept Group</strong>, then save your <strong>Purpose</strong>, <strong>Progress</strong>, and <strong>Next Action</strong>.</li>
                <li>Click <strong>Resume Activity</strong> anytime to reuse open tabs and reopen missing ones without duplicates.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section" id="contact">
        <div className="lp-container">
          <div className="lp-contact-card">
            <div className="lp-contact-left">
              <span className="lp-eyebrow">Creator &amp; Contact</span>
              <h2>Shaik Fayaz Hussain</h2>
              <p>
                &ldquo;Hi, I&apos;m Fayaz, I create, break, learn, and create again.&rdquo;
              </p>
            </div>
            <div className="lp-contact-links">
              <a href="mailto:sfayazh15@gmail.com" className="lp-contact-item">
                <Mail size={16} />
                <div>
                  <span className="lp-contact-lbl">Email</span>
                  <strong>sfayazh15@gmail.com</strong>
                </div>
              </a>
              <a
                href="https://github.com/SHAIKFAYAZHUSSAIN/ghost-tab"
                target="_blank"
                rel="noreferrer"
                className="lp-contact-item"
              >
                <GitBranch size={16} />
                <div>
                  <span className="lp-contact-lbl">GitHub Repository</span>
                  <strong>github.com/SHAIKFAYAZHUSSAIN/ghost-tab</strong>
                </div>
                <ExternalLink size={14} />
              </a>
              <div className="lp-contact-item lp-contact-static">
                <User size={16} />
                <div>
                  <span className="lp-contact-lbl">Author</span>
                  <strong>Shaik Fayaz Hussain</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <span>Ghost Tab — Built by Shaik Fayaz Hussain · Local-first Manifest V3</span>
          <span>Permissions: tabs · storage · sidePanel · alarms (no history, no scraping)</span>
        </div>
      </footer>
    </div>
  );
}
