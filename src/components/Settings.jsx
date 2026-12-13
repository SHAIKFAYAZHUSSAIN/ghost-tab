import React, { useState } from 'react';
import {
  ArrowLeft,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Trash2,
  Plus,
  X
} from 'lucide-react';

export default function Settings({
  settings,
  stats,
  onBack,
  onTogglePaused,
  onChangeTheme,
  onAddExcludedDomain,
  onRemoveExcludedDomain,
  onWipeAllData,
  busy = false
}) {
  const [domainInput, setDomainInput] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  async function handleAddDomain(e) {
    e.preventDefault();
    if (!domainInput.trim()) return;
    await onAddExcludedDomain(domainInput.trim());
    setDomainInput('');
  }

  return (
    <div className="gt-view">
      <header className="gt-sub-header">
        <button type="button" className="gt-icon-btn" onClick={onBack} aria-label="Back to dashboard">
          <ArrowLeft size={16} />
        </button>
        <h2>Privacy &amp; Settings</h2>
      </header>

      <section className="gt-section">
        <div className="gt-card gt-setting-row">
          <div>
            <div className="gt-setting-title">Browsing Activity Observation</div>
            <div className="gt-setting-desc">
              {settings.paused
                ? 'Paused. No tab events are being recorded.'
                : 'Active locally. Tab transitions and metadata stay on your device.'}
            </div>
          </div>
          <button
            type="button"
            className={`gt-btn gt-btn--sm ${settings.paused ? 'gt-btn--primary' : 'gt-btn--ghost'}`}
            onClick={() => onTogglePaused(!settings.paused)}
            disabled={busy}
          >
            {settings.paused ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
            <span>{settings.paused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </section>

      <section className="gt-section">
        <h3 className="gt-section-title">Appearance</h3>
        <div className="gt-segmented">
          {['system', 'light', 'dark'].map((mode) => (
            <button
              key={mode}
              type="button"
              className={`gt-seg-btn ${settings.theme === mode ? 'is-active' : ''}`}
              onClick={() => onChangeTheme(mode)}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <section className="gt-section">
        <h3 className="gt-section-title">Excluded Websites</h3>
        <p className="gt-helper-text">
          Excluded domains are never tracked, and adding one immediately purges matching stored tabs and events.
        </p>

        <form className="gt-inline-form" onSubmit={handleAddDomain}>
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="e.g., bankofamerica.com or mail.google.com"
            aria-label="Domain to exclude"
          />
          <button type="submit" className="gt-btn gt-btn--primary gt-btn--sm" disabled={busy}>
            <Plus size={13} />
            <span>Exclude</span>
          </button>
        </form>

        <div className="gt-pill-list">
          {settings.excludedDomains.length === 0 ? (
            <span className="gt-card-muted">No excluded domains configured.</span>
          ) : (
            settings.excludedDomains.map((dom) => (
              <span key={dom} className="gt-domain-pill">
                <span>{dom}</span>
                <button
                  type="button"
                  onClick={() => onRemoveExcludedDomain(dom)}
                  aria-label={`Remove ${dom} from exclusions`}
                >
                  <X size={12} />
                </button>
              </span>
            ))
          )}
        </div>
      </section>

      <section className="gt-section">
        <h3 className="gt-section-title">
          <ShieldCheck size={14} /> Permissions &amp; Local Storage
        </h3>
        <div className="gt-card gt-privacy-card">
          <ul className="gt-privacy-list">
            <li><strong>tabs:</strong> Read tab titles/URLs and switch/restore tabs when resuming an activity.</li>
            <li><strong>storage &amp; IndexedDB:</strong> Store activities, notes, and local graph edges solely on your machine.</li>
            <li><strong>sidePanel:</strong> Render the Ghost Tab workspace beside your browser window.</li>
            <li><strong>alarms:</strong> Periodically prune old events and refresh local clustering.</li>
          </ul>
          <p className="gt-helper-text">
            Zero external APIs, zero analytics, zero content scraping, and zero <code>history</code> permission.
            Currently holding {stats?.totalTrackedTabs ?? 0} tracked tabs and {stats?.totalEvents ?? 0} events locally.
          </p>
        </div>
      </section>

      <section className="gt-section">
        <h3 className="gt-section-title">Data Management</h3>
        <div className="gt-card gt-danger-zone">
          {!confirmWipe ? (
            <button
              type="button"
              className="gt-btn gt-btn--danger gt-btn--sm"
              onClick={() => setConfirmWipe(true)}
            >
              <Trash2 size={13} />
              <span>Delete All Stored Data</span>
            </button>
          ) : (
            <div className="gt-confirm-row">
              <span>Erase all activities, notes, events, and constraints?</span>
              <div className="gt-confirm-actions">
                <button
                  type="button"
                  className="gt-btn gt-btn--danger gt-btn--sm"
                  onClick={async () => {
                    await onWipeAllData();
                    setConfirmWipe(false);
                  }}
                  disabled={busy}
                >
                  Confirm Wipe
                </button>
                <button
                  type="button"
                  className="gt-btn gt-btn--ghost gt-btn--sm"
                  onClick={() => setConfirmWipe(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
