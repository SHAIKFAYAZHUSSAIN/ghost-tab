import React, { useState } from 'react';
import Dashboard from '../../src/components/Dashboard.jsx';
import ActivityDetails from '../../src/components/ActivityDetails.jsx';
import Settings from '../../src/components/Settings.jsx';

const now = Date.now();

function buildInitialDemoState() {
  return {
    settings: {
      paused: false,
      excludedDomains: ['bankofamerica.com'],
      theme: 'light',
      uiRevision: 1
    },
    activeActivities: [
      {
        id: 'demo_ai',
        name: 'AI Research',
        purpose: 'Compare Transformer attention scaling with HuggingFace benchmarks',
        notes: 'Check LoRA fine-tuning notes before switching models.',
        progress: 'Completed paper Section 3.2 & PyTorch tensor check',
        nextAction: 'Run calibration script on Kaggle tabular split',
        status: 'active',
        lastActiveAt: now - 14 * 60 * 1000,
        openTabCount: 2,
        tabRefs: [
          {
            nodeId: 'ai_1',
            url: 'https://arxiv.org/abs/1706.03762',
            cleanUrl: 'https://arxiv.org/abs/1706.03762',
            title: 'Attention Is All You Need — arXiv',
            isOpen: true
          },
          {
            nodeId: 'ai_2',
            url: 'https://pytorch.org/docs/stable/tensors.html',
            cleanUrl: 'https://pytorch.org/docs/stable/tensors.html',
            title: 'PyTorch Tensor Documentation',
            isOpen: true
          },
          {
            nodeId: 'ai_3',
            url: 'https://huggingface.co/docs/transformers',
            cleanUrl: 'https://huggingface.co/docs/transformers',
            title: 'HuggingFace Transformers Docs',
            isOpen: false
          }
        ]
      }
    ],
    pausedActivities: [
      {
        id: 'demo_py',
        name: 'Python Learning',
        purpose: 'Master OOP inheritance and async I/O patterns',
        notes: 'Revisit dataclasses after finishing asyncio gather.',
        progress: 'Reviewed classes and super() resolution',
        nextAction: 'Write 3 async producer-consumer exercises',
        status: 'paused',
        lastActiveAt: now - 26 * 3600 * 1000,
        openTabCount: 0,
        tabRefs: [
          {
            nodeId: 'py_1',
            url: 'https://docs.python.org/3/tutorial/classes.html',
            cleanUrl: 'https://docs.python.org/3/tutorial/classes.html',
            title: '9. Classes — Python 3.13 Documentation',
            isOpen: false
          },
          {
            nodeId: 'py_2',
            url: 'https://realpython.com/async-io-python/',
            cleanUrl: 'https://realpython.com/async-io-python/',
            title: 'Async IO in Python — Real Python',
            isOpen: false
          }
        ]
      }
    ],
    suggestions: [
      {
        id: 'demo_sug_web',
        suggestedName: 'Web Development',
        confidence: 0.87,
        uncertainty: 'high',
        tabIds: ['web_1', 'web_2', 'web_3'],
        tabs: [
          { id: 'web_1', url: 'https://react.dev/reference/react/useEffect', title: 'useEffect — React Reference' },
          { id: 'web_2', url: 'https://vite.dev/guide/build.html', title: 'Building for Production — Vite' },
          { id: 'web_3', url: 'https://developer.chrome.com/docs/extensions/reference/api/sidePanel', title: 'chrome.sidePanel API' }
        ]
      }
    ],
    unassignedTabs: [
      {
        id: 'u_weather',
        url: 'https://weather.com/today',
        cleanUrl: 'https://weather.com/today',
        title: 'Local Weather Forecast',
        domain: 'weather.com',
        isOpen: true,
        hint: null
      },
      {
        id: 'u_sklearn',
        url: 'https://scikit-learn.org/stable/modules/linear_model.html',
        cleanUrl: 'https://scikit-learn.org/stable/modules/linear_model.html',
        title: '1.1. Linear Models — scikit-learn',
        domain: 'scikit-learn.org',
        isOpen: true,
        hint: { activityId: 'demo_ai', activityName: 'AI Research', confidence: 0.78 }
      }
    ],
    stats: {
      totalTrackedTabs: 12,
      openTrackedTabs: 4,
      totalEvents: 48
    }
  };
}

export default function MockGhostTabPanel() {
  const [state, setState] = useState(buildInitialDemoState);
  const [view, setView] = useState('dashboard');
  const [selectedId, setSelectedId] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const allActivities = [...state.activeActivities, ...state.pausedActivities];
  const selectedActivity = allActivities.find((a) => a.id === selectedId) || null;
  const theme = state.settings.theme === 'dark' ? 'dark' : 'light';

  const updateActivity = (id, updater) => {
    setState((prev) => {
      const all = [...prev.activeActivities, ...prev.pausedActivities].map((a) =>
        a.id === id ? updater(a) : a
      );
      return {
        ...prev,
        activeActivities: all.filter((a) => a.status === 'active'),
        pausedActivities: all.filter((a) => a.status === 'paused')
      };
    });
  };

  return (
    <div className="preview-panel-frame" data-theme={theme}>
      <div className="preview-panel-toolbar">
        <span>Interactive Chrome Side Panel Preview</span>
        <button
          type="button"
          className="preview-reset-btn"
          onClick={() => {
            setState(buildInitialDemoState());
            setView('dashboard');
            setSelectedId(null);
            notify('Demo state reset');
          }}
        >
          Reset Demo
        </button>
      </div>

      <div className="gt-shell preview-gt-shell">
        {toast && <div className="gt-toast">{toast}</div>}

        {view === 'settings' ? (
          <Settings
            settings={state.settings}
            stats={state.stats}
            onBack={() => setView('dashboard')}
            onTogglePaused={(paused) => {
              setState((p) => ({ ...p, settings: { ...p.settings, paused } }));
              notify(paused ? 'Observation paused' : 'Observation resumed');
            }}
            onChangeTheme={(t) =>
              setState((p) => ({ ...p, settings: { ...p.settings, theme: t } }))
            }
            onAddExcludedDomain={(dom) => {
              const clean = dom.trim().toLowerCase().replace(/^www\./, '');
              if (!clean) return;
              setState((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  excludedDomains: Array.from(new Set([...p.settings.excludedDomains, clean]))
                }
              }));
              notify(`Excluded ${clean}`);
            }}
            onRemoveExcludedDomain={(dom) => {
              setState((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  excludedDomains: p.settings.excludedDomains.filter((d) => d !== dom)
                }
              }));
            }}
            onWipeAllData={() => {
              setState({
                ...buildInitialDemoState(),
                activeActivities: [],
                pausedActivities: [],
                suggestions: [],
                unassignedTabs: []
              });
              setView('dashboard');
              notify('All demo data cleared');
            }}
          />
        ) : view === 'details' && selectedActivity ? (
          <ActivityDetails
            activity={selectedActivity}
            allActivities={allActivities}
            unassignedTabs={state.unassignedTabs}
            onBack={() => setView('dashboard')}
            onResume={(id) => {
              let reused = 0;
              let restored = 0;
              updateActivity(id, (a) => {
                const refs = a.tabRefs.map((r) => {
                  if (r.isOpen) reused += 1;
                  else restored += 1;
                  return { ...r, isOpen: true };
                });
                return {
                  ...a,
                  status: 'active',
                  lastActiveAt: Date.now(),
                  openTabCount: refs.length,
                  tabRefs: refs
                };
              });
              notify(`Resumed: ${reused} reused, ${restored} restored`);
            }}
            onPause={(id) => {
              updateActivity(id, (a) => ({ ...a, status: 'paused' }));
              notify('Activity paused');
            }}
            onDelete={(id) => {
              setState((p) => ({
                ...p,
                activeActivities: p.activeActivities.filter((a) => a.id !== id),
                pausedActivities: p.pausedActivities.filter((a) => a.id !== id)
              }));
              setView('dashboard');
              setSelectedId(null);
              notify('Activity deleted');
            }}
            onSaveMemory={(id, patch) => {
              updateActivity(id, (a) => ({ ...a, ...patch, updatedAt: Date.now() }));
              notify('Memory saved');
            }}
            onFocusTab={(tab) => notify(`Focused: ${tab.title}`)}
            onRemoveTab={(nodeId, actId) => {
              updateActivity(actId, (a) => {
                const next = a.tabRefs.filter((r) => r.nodeId !== nodeId);
                return {
                  ...a,
                  tabRefs: next,
                  openTabCount: next.filter((r) => r.isOpen).length
                };
              });
              notify('Tab removed (constraint learned)');
            }}
            onAssignTab={(tabId, targetId) => {
              const found = state.unassignedTabs.find((u) => u.id === tabId);
              if (!found) return;
              setState((p) => ({
                ...p,
                unassignedTabs: p.unassignedTabs.filter((u) => u.id !== tabId)
              }));
              updateActivity(targetId, (a) => {
                const next = [
                  ...a.tabRefs,
                  {
                    nodeId: found.id,
                    url: found.url,
                    cleanUrl: found.cleanUrl,
                    title: found.title,
                    isOpen: true
                  }
                ];
                return { ...a, tabRefs: next, openTabCount: next.filter((r) => r.isOpen).length };
              });
              notify('Tab assigned');
            }}
            onMerge={(srcId, dstId) => {
              const src = allActivities.find((a) => a.id === srcId);
              if (!src) return;
              updateActivity(dstId, (dst) => ({
                ...dst,
                tabRefs: [...dst.tabRefs, ...src.tabRefs],
                openTabCount: dst.openTabCount + src.openTabCount
              }));
              setState((p) => ({
                ...p,
                activeActivities: p.activeActivities.filter((a) => a.id !== srcId),
                pausedActivities: p.pausedActivities.filter((a) => a.id !== srcId)
              }));
              setSelectedId(dstId);
              notify('Activities merged');
            }}
            onSeparate={(actId, splitIds, newName) => {
              const src = allActivities.find((a) => a.id === actId);
              if (!src) return;
              const splitSet = new Set(splitIds);
              const moved = src.tabRefs.filter((r) => splitSet.has(r.nodeId));
              const kept = src.tabRefs.filter((r) => !splitSet.has(r.nodeId));
              const newAct = {
                id: `demo_${Date.now()}`,
                name: newName || `${src.name} (Split)`,
                purpose: '',
                notes: '',
                progress: '',
                nextAction: '',
                status: 'active',
                lastActiveAt: Date.now(),
                openTabCount: moved.filter((r) => r.isOpen).length,
                tabRefs: moved
              };
              updateActivity(actId, (a) => ({
                ...a,
                tabRefs: kept,
                openTabCount: kept.filter((r) => r.isOpen).length
              }));
              setState((p) => ({ ...p, activeActivities: [newAct, ...p.activeActivities] }));
              setSelectedId(newAct.id);
              notify('Separated into new activity');
            }}
          />
        ) : (
          <Dashboard
            state={state}
            onOpenActivity={(id) => {
              setSelectedId(id);
              setView('details');
            }}
            onOpenSettings={() => setView('settings')}
            onRefresh={() => notify('Refreshed Ghost Graph suggestions')}
            onAcceptSuggestion={(sugId) => {
              const sug = state.suggestions.find((s) => s.id === sugId);
              if (!sug) return;
              const newAct = {
                id: `demo_${Date.now()}`,
                name: sug.suggestedName,
                purpose: '',
                notes: '',
                progress: '',
                nextAction: '',
                status: 'active',
                lastActiveAt: Date.now(),
                openTabCount: sug.tabs.length,
                tabRefs: sug.tabs.map((t) => ({
                  nodeId: t.id,
                  url: t.url,
                  cleanUrl: t.url,
                  title: t.title,
                  isOpen: true
                }))
              };
              setState((p) => ({
                ...p,
                suggestions: p.suggestions.filter((s) => s.id !== sugId),
                activeActivities: [newAct, ...p.activeActivities]
              }));
              setSelectedId(newAct.id);
              setView('details');
              notify('Group saved — add purpose or next action');
            }}
            onRejectSuggestion={(sugId) => {
              setState((p) => ({
                ...p,
                suggestions: p.suggestions.filter((s) => s.id !== sugId)
              }));
              notify('Suggestion dismissed (cannot-link recorded)');
            }}
            onCreateActivity={(payload) => {
              const chosen = state.unassignedTabs.filter((u) => payload.tabNodeIds.includes(u.id));
              const newAct = {
                id: `demo_${Date.now()}`,
                name: payload.name,
                purpose: payload.purpose,
                notes: '',
                progress: '',
                nextAction: payload.nextAction,
                status: 'active',
                lastActiveAt: Date.now(),
                openTabCount: chosen.length,
                tabRefs: chosen.map((t) => ({
                  nodeId: t.id,
                  url: t.url,
                  cleanUrl: t.cleanUrl,
                  title: t.title,
                  isOpen: true
                }))
              };
              setState((p) => ({
                ...p,
                unassignedTabs: p.unassignedTabs.filter((u) => !payload.tabNodeIds.includes(u.id)),
                activeActivities: [newAct, ...p.activeActivities]
              }));
              setSelectedId(newAct.id);
              setView('details');
              notify('Activity created');
            }}
            onResumeActivity={(id) => {
              let reused = 0;
              let restored = 0;
              updateActivity(id, (a) => {
                const refs = a.tabRefs.map((r) => {
                  if (r.isOpen) reused += 1;
                  else restored += 1;
                  return { ...r, isOpen: true };
                });
                return {
                  ...a,
                  status: 'active',
                  lastActiveAt: Date.now(),
                  openTabCount: refs.length,
                  tabRefs: refs
                };
              });
              setSelectedId(id);
              setView('details');
              notify(`Resumed: ${reused} reused, ${restored} restored`);
            }}
            onPauseActivity={(id) => {
              updateActivity(id, (a) => ({ ...a, status: 'paused' }));
              notify('Activity paused');
            }}
            onFocusTab={(tab) => notify(`Focused: ${tab.title}`)}
            onAssignTab={(tabId, targetId) => {
              const found = state.unassignedTabs.find((u) => u.id === tabId);
              if (!found) return;
              setState((p) => ({
                ...p,
                unassignedTabs: p.unassignedTabs.filter((u) => u.id !== tabId)
              }));
              updateActivity(targetId, (a) => {
                const next = [
                  ...a.tabRefs,
                  {
                    nodeId: found.id,
                    url: found.url,
                    cleanUrl: found.cleanUrl,
                    title: found.title,
                    isOpen: true
                  }
                ];
                return { ...a, tabRefs: next, openTabCount: next.filter((r) => r.isOpen).length };
              });
              notify('Assigned tab to activity');
            }}
            onTogglePaused={(paused) => {
              setState((p) => ({ ...p, settings: { ...p.settings, paused } }));
              notify(paused ? 'Observation paused' : 'Observation resumed');
            }}
            onToggleTheme={() =>
              setState((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  theme: p.settings.theme === 'dark' ? 'light' : 'dark'
                }
              }))
            }
          />
        )}
      </div>
    </div>
  );
}
