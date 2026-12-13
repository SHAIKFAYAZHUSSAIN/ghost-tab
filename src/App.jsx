import React, { useEffect, useState, useCallback } from 'react';
import Dashboard from './components/Dashboard.jsx';
import ActivityDetails from './components/ActivityDetails.jsx';
import Settings from './components/Settings.jsx';
import { activityService } from './services/activityService.js';
import { tabService } from './services/tabService.js';
import { subscribeToStateChanges } from './services/database.js';

const EMPTY_STATE = {
  settings: { paused: false, excludedDomains: [], theme: 'system', uiRevision: 0 },
  activeActivities: [],
  pausedActivities: [],
  suggestions: [],
  unassignedTabs: [],
  stats: { totalTrackedTabs: 0, openTrackedTabs: 0, totalEvents: 0 }
};

export default function App() {
  const [state, setState] = useState(EMPTY_STATE);
  const [view, setView] = useState('dashboard'); // 'dashboard' | 'details' | 'settings'
  const [selectedActivityId, setSelectedActivityId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadState = useCallback(async () => {
    try {
      const next = await activityService.getDashboardState();
      setState(next);
    } catch (err) {
      showToast(err.message || 'Failed to load Ghost Tab state', true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadState();
    const unsub = subscribeToStateChanges(() => {
      loadState();
    });
    return unsub;
  }, [loadState]);

  // Apply light/dark theme attribute cleanly
  useEffect(() => {
    const mode = state.settings.theme || 'system';
    if (mode === 'system') {
      const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    } else {
      document.documentElement.dataset.theme = mode;
    }
  }, [state.settings.theme]);

  async function runAction(fn, successMsg = null) {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.state) setState(res.state);
      if (successMsg) showToast(successMsg);
      return res;
    } catch (err) {
      showToast(err.message || 'Action failed', true);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const allActivities = [...state.activeActivities, ...state.pausedActivities];
  const selectedActivity = allActivities.find((a) => a.id === selectedActivityId) || null;

  if (loading) {
    return (
      <div className="gt-shell gt-loading">
        <p>Loading Ghost Tab…</p>
      </div>
    );
  }

  return (
    <div className="gt-shell">
      {toast && (
        <div className={`gt-toast ${toast.isError ? 'is-error' : ''}`} role="status">
          {toast.msg}
        </div>
      )}

      {view === 'settings' ? (
        <Settings
          settings={state.settings}
          stats={state.stats}
          busy={busy}
          onBack={() => setView('dashboard')}
          onTogglePaused={(paused) =>
            runAction(
              () => activityService.setPaused(paused),
              paused ? 'Observation paused' : 'Observation resumed'
            )
          }
          onChangeTheme={(theme) => runAction(() => activityService.setTheme(theme))}
          onAddExcludedDomain={(dom) =>
            runAction(() => activityService.addExcludedDomain(dom), `Excluded ${dom}`)
          }
          onRemoveExcludedDomain={(dom) =>
            runAction(() => activityService.removeExcludedDomain(dom), `Removed ${dom}`)
          }
          onWipeAllData={() =>
            runAction(async () => {
              const res = await activityService.wipeAllData();
              setSelectedActivityId(null);
              setView('dashboard');
              return res;
            }, 'All local Ghost Tab data deleted')
          }
        />
      ) : view === 'details' && selectedActivity ? (
        <ActivityDetails
          activity={selectedActivity}
          allActivities={allActivities}
          unassignedTabs={state.unassignedTabs}
          busy={busy}
          onBack={() => setView('dashboard')}
          onResume={async (id) => {
            const res = await runAction(() => activityService.resumeActivity(id));
            if (res) {
              showToast(
                `Resumed: ${res.reusedCount} reused, ${res.restoredCount} restored`
              );
            }
          }}
          onPause={(id) =>
            runAction(() => activityService.pauseActivity(id), 'Activity paused')
          }
          onDelete={(id) =>
            runAction(async () => {
              const res = await activityService.deleteActivity(id);
              setSelectedActivityId(null);
              setView('dashboard');
              return res;
            }, 'Activity deleted')
          }
          onSaveMemory={(id, patch) =>
            runAction(() => activityService.updateActivityMemory(id, patch), 'Memory saved')
          }
          onFocusTab={(tab) => tabService.focusTab(tab)}
          onRemoveTab={(tabNodeId, actId) =>
            runAction(() => tabService.removeTab(tabNodeId, actId), 'Tab removed from activity')
          }
          onAssignTab={(tabNodeId, targetId) =>
            runAction(() => tabService.assignTab(tabNodeId, targetId), 'Tab moved')
          }
          onMerge={(sourceId, targetId) =>
            runAction(async () => {
              const res = await activityService.mergeActivities(sourceId, targetId);
              setSelectedActivityId(targetId);
              return res;
            }, 'Activities merged')
          }
          onSeparate={(actId, tabIds, newName) =>
            runAction(async () => {
              const res = await activityService.separateActivity(actId, tabIds, newName);
              if (res?.activity?.id) setSelectedActivityId(res.activity.id);
              return res;
            }, 'Created separated activity')
          }
        />
      ) : (
        <Dashboard
          state={state}
          busy={busy}
          onOpenActivity={(id) => {
            setSelectedActivityId(id);
            setView('details');
          }}
          onOpenSettings={() => setView('settings')}
          onRefresh={() =>
            runAction(async () => ({ state: await activityService.recomputeSuggestions() }))
          }
          onAcceptSuggestion={(id) =>
            runAction(async () => {
              const res = await activityService.acceptSuggestion(id);
              if (res?.activity?.id) {
                setSelectedActivityId(res.activity.id);
                setView('details');
              }
              return res;
            }, 'Activity saved — add your purpose or next action')
          }
          onRejectSuggestion={(id) =>
            runAction(() => activityService.rejectSuggestion(id), 'Suggestion dismissed')
          }
          onCreateActivity={(payload) =>
            runAction(async () => {
              const res = await activityService.createActivity(payload);
              if (res?.activity?.id) {
                setSelectedActivityId(res.activity.id);
                setView('details');
              }
              return res;
            }, 'Activity created')
          }
          onResumeActivity={async (id) => {
            const res = await runAction(() => activityService.resumeActivity(id));
            if (res) {
              setSelectedActivityId(id);
              setView('details');
              showToast(
                `Resumed: ${res.reusedCount} reused, ${res.restoredCount} restored`
              );
            }
          }}
          onPauseActivity={(id) =>
            runAction(() => activityService.pauseActivity(id), 'Activity paused')
          }
          onFocusTab={(tab) => tabService.focusTab(tab)}
          onAssignTab={(tabNodeId, targetId) =>
            runAction(() => tabService.assignTab(tabNodeId, targetId), 'Tab assigned')
          }
          onTogglePaused={(paused) =>
            runAction(
              () => activityService.setPaused(paused),
              paused ? 'Observation paused' : 'Observation resumed'
            )
          }
          onToggleTheme={() => {
            const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
            const next = current === 'dark' ? 'light' : 'dark';
            runAction(() => activityService.setTheme(next));
          }}
        />
      )}
    </div>
  );
}
