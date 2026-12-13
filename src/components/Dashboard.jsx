import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  Sun,
  Moon,
  PauseCircle,
  PlayCircle,
  Search,
  Check,
  X
} from 'lucide-react';
import ActivityCard from './ActivityCard.jsx';
import TabItem from './TabItem.jsx';

export default function Dashboard({
  state,
  onOpenActivity,
  onOpenSettings,
  onRefresh,
  onAcceptSuggestion,
  onRejectSuggestion,
  onCreateActivity,
  onResumeActivity,
  onPauseActivity,
  onFocusTab,
  onAssignTab,
  onTogglePaused,
  onToggleTheme,
  busy = false
}) {
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [newNextAction, setNewNextAction] = useState('');
  const [pickedTabIds, setPickedTabIds] = useState([]);

  const {
    settings,
    activeActivities = [],
    pausedActivities = [],
    suggestions = [],
    unassignedTabs = []
  } = state;

  const allActivities = [...activeActivities, ...pausedActivities];
  const q = query.trim().toLowerCase();

  const matchesActivity = (a) => {
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      (a.purpose || '').toLowerCase().includes(q) ||
      (a.nextAction || '').toLowerCase().includes(q) ||
      a.tabRefs?.some((r) => (r.title || '').toLowerCase().includes(q) || (r.url || '').toLowerCase().includes(q))
    );
  };

  const matchesTab = (t) => {
    if (!q) return true;
    return (
      (t.title || '').toLowerCase().includes(q) ||
      (t.url || '').toLowerCase().includes(q)
    );
  };

  const filteredActive = activeActivities.filter(matchesActivity);
  const filteredPaused = pausedActivities.filter(matchesActivity);
  const filteredUnassigned = unassignedTabs.filter(matchesTab);

  function togglePickTab(id) {
    setPickedTabIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    await onCreateActivity({
      name: newName.trim(),
      purpose: newPurpose.trim(),
      nextAction: newNextAction.trim(),
      tabNodeIds: pickedTabIds
    });
    setNewName('');
    setNewPurpose('');
    setNewNextAction('');
    setPickedTabIds([]);
    setShowCreate(false);
  }

  return (
    <div className="gt-view">
      <header className="gt-header">
        <div className="gt-brand">
          <div className="gt-brand-row">
            <h1>Ghost Tab</h1>
            <button
              type="button"
              className={`gt-status-pill ${settings.paused ? 'is-paused' : 'is-live'}`}
              onClick={() => onTogglePaused(!settings.paused)}
              title={settings.paused ? 'Click to resume observation' : 'Click to pause observation'}
            >
              {settings.paused ? <PauseCircle size={12} /> : <PlayCircle size={12} />}
              <span>{settings.paused ? 'Paused' : 'Observing'}</span>
            </button>
          </div>
          <p className="gt-tagline">Your browser remembers where you left off.</p>
        </div>

        <div className="gt-header-actions">
          <button
            type="button"
            className="gt-icon-btn"
            onClick={onRefresh}
            disabled={busy}
            title="Re-detect activities"
            aria-label="Re-detect activities"
          >
            <RefreshCw size={15} className={busy ? 'gt-spin' : ''} />
          </button>
          <button
            type="button"
            className="gt-icon-btn"
            onClick={onToggleTheme}
            title="Toggle light/dark theme"
            aria-label="Toggle theme"
          >
            {settings.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button
            type="button"
            className="gt-icon-btn"
            onClick={onOpenSettings}
            title="Privacy & Settings"
            aria-label="Privacy & Settings"
          >
            <SettingsIcon size={15} />
          </button>
        </div>
      </header>

      <div className="gt-toolbar">
        <div className="gt-search-box">
          <Search size={14} className="gt-search-icon" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search activities, notes, or open tabs…"
            aria-label="Search activities and tabs"
          />
        </div>
        <button
          type="button"
          className="gt-btn gt-btn--primary gt-btn--sm"
          onClick={() => setShowCreate((v) => !v)}
        >
          <Plus size={14} />
          <span>Create Activity</span>
        </button>
      </div>

      {showCreate && (
        <form className="gt-card gt-create-panel" onSubmit={handleCreateSubmit}>
          <div className="gt-section-head">
            <h3 className="gt-section-title">New Activity</h3>
            <button
              type="button"
              className="gt-icon-btn"
              onClick={() => setShowCreate(false)}
              aria-label="Close create activity"
            >
              <X size={14} />
            </button>
          </div>

          <div className="gt-field">
            <label htmlFor="gt-new-name">Name</label>
            <input
              id="gt-new-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., College Assignment — Lab 3"
              required
            />
          </div>
          <div className="gt-field">
            <label htmlFor="gt-new-purpose">Purpose (optional)</label>
            <input
              id="gt-new-purpose"
              type="text"
              value={newPurpose}
              onChange={(e) => setNewPurpose(e.target.value)}
              placeholder="What are you trying to accomplish?"
            />
          </div>
          <div className="gt-field">
            <label htmlFor="gt-new-next">Next Action (optional)</label>
            <input
              id="gt-new-next"
              type="text"
              value={newNextAction}
              onChange={(e) => setNewNextAction(e.target.value)}
              placeholder="First step when you resume"
            />
          </div>

          {unassignedTabs.length > 0 && (
            <div className="gt-field">
              <label>Include Open Unassigned Tabs</label>
              <div className="gt-pick-list">
                {unassignedTabs.map((t) => (
                  <label key={t.id} className="gt-pick-item">
                    <input
                      type="checkbox"
                      checked={pickedTabIds.includes(t.id)}
                      onChange={() => togglePickTab(t.id)}
                    />
                    <span>{t.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="gt-form-footer">
            <button type="submit" className="gt-btn gt-btn--primary gt-btn--sm" disabled={busy}>
              Save Activity
            </button>
          </div>
        </form>
      )}

      {suggestions.length > 0 && (
        <section className="gt-section">
          <div className="gt-section-head">
            <h2 className="gt-section-title">
              <Sparkles size={13} /> Suggested Activities ({suggestions.length})
            </h2>
          </div>

          <div className="gt-stack">
            {suggestions.map((sug) => (
              <div key={sug.id} className="gt-card gt-suggestion-card">
                <div className="gt-card-top">
                  <span className="gt-card-title">{sug.suggestedName}</span>
                  <span className={`gt-confidence is-${sug.uncertainty}`}>
                    {Math.round(sug.confidence * 100)}%{' '}
                    {sug.uncertainty === 'high'
                      ? 'confident'
                      : sug.uncertainty === 'medium'
                      ? 'possible'
                      : 'uncertain'}
                  </span>
                </div>

                <p className="gt-helper-text">
                  Detected {sug.tabs.length} related tabs from your switching &amp; topic signals.
                </p>

                <ul className="gt-sug-tabs">
                  {sug.tabs.map((t) => (
                    <li key={t.id} title={t.url}>
                      {t.title || t.url}
                    </li>
                  ))}
                </ul>

                <div className="gt-card-actions">
                  <button
                    type="button"
                    className="gt-btn gt-btn--primary gt-btn--sm"
                    onClick={() => onAcceptSuggestion(sug.id)}
                    disabled={busy}
                  >
                    <Check size={13} />
                    <span>Accept Group</span>
                  </button>
                  <button
                    type="button"
                    className="gt-btn gt-btn--ghost gt-btn--sm"
                    onClick={() => onRejectSuggestion(sug.id)}
                    disabled={busy}
                  >
                    <X size={13} />
                    <span>Not Related</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="gt-section">
        <div className="gt-section-head">
          <h2 className="gt-section-title">Active Activities ({filteredActive.length})</h2>
        </div>

        {filteredActive.length > 0 ? (
          <div className="gt-stack">
            {filteredActive.map((act) => (
              <ActivityCard
                key={act.id}
                activity={act}
                onOpen={onOpenActivity}
                onResume={onResumeActivity}
                onPause={onPauseActivity}
                busy={busy}
              />
            ))}
          </div>
        ) : (
          <div className="gt-empty-box">
            No active activities yet. Browse across a few tabs for Ghost Tab to suggest a group, or click <strong>Create Activity</strong>.
          </div>
        )}
      </section>

      <section className="gt-section">
        <div className="gt-section-head">
          <h2 className="gt-section-title">Recently Paused ({filteredPaused.length})</h2>
        </div>

        {filteredPaused.length > 0 ? (
          <div className="gt-stack">
            {filteredPaused.map((act) => (
              <ActivityCard
                key={act.id}
                activity={act}
                onOpen={onOpenActivity}
                onResume={onResumeActivity}
                onPause={onPauseActivity}
                busy={busy}
              />
            ))}
          </div>
        ) : (
          <div className="gt-empty-box">
            Paused activities appear here so you can resume right where you left off.
          </div>
        )}
      </section>

      <section className="gt-section">
        <div className="gt-section-head">
          <h2 className="gt-section-title">Unassigned Tabs ({filteredUnassigned.length})</h2>
        </div>

        {filteredUnassigned.length > 0 ? (
          <div className="gt-tab-list">
            {filteredUnassigned.map((tab) => (
              <TabItem
                key={tab.id}
                tab={tab}
                onFocus={onFocusTab}
                onAssign={onAssignTab}
                activities={allActivities}
                hint={tab.hint}
              />
            ))}
          </div>
        ) : (
          <div className="gt-empty-box">
            All currently open tabs are organized or waiting for stronger signals.
          </div>
        )}
      </section>
    </div>
  );
}
