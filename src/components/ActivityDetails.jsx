import React, { useState } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  Trash2,
  GitMerge,
  Split,
  Plus
} from 'lucide-react';
import MemoryEditor from './MemoryEditor.jsx';
import TabItem from './TabItem.jsx';
import { formatRelativeTime } from '../services/database.js';

export default function ActivityDetails({
  activity,
  allActivities = [],
  unassignedTabs = [],
  onBack,
  onResume,
  onPause,
  onDelete,
  onSaveMemory,
  onFocusTab,
  onRemoveTab,
  onAssignTab,
  onMerge,
  onSeparate,
  busy = false
}) {
  const [splitMode, setSplitMode] = useState(false);
  const [selectedForSplit, setSelectedForSplit] = useState([]);
  const [splitName, setSplitName] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const otherActivities = allActivities.filter((a) => a.id !== activity.id);

  function toggleSplitSelection(nodeId) {
    setSelectedForSplit((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  }

  async function handleSeparateSubmit(e) {
    e.preventDefault();
    if (!selectedForSplit.length) return;
    await onSeparate(activity.id, selectedForSplit, splitName);
    setSelectedForSplit([]);
    setSplitName('');
    setSplitMode(false);
  }

  async function handleMerge() {
    if (!mergeTargetId) return;
    await onMerge(activity.id, mergeTargetId);
  }

  return (
    <div className="gt-view">
      <header className="gt-sub-header">
        <button type="button" className="gt-icon-btn" onClick={onBack} aria-label="Back to dashboard">
          <ArrowLeft size={16} />
        </button>
        <div className="gt-sub-header-title">
          <h2>{activity.name}</h2>
          <span className="gt-sub-meta">
            {activity.status === 'paused' ? 'Paused' : 'Active'} · Last active{' '}
            {formatRelativeTime(activity.lastActiveAt)}
          </span>
        </div>
      </header>

      <div className="gt-detail-toolbar">
        <button
          type="button"
          className="gt-btn gt-btn--primary gt-btn--sm"
          onClick={() => onResume(activity.id)}
          disabled={busy}
        >
          <Play size={13} />
          <span>Resume Activity</span>
        </button>

        {activity.status === 'active' && (
          <button
            type="button"
            className="gt-btn gt-btn--ghost gt-btn--sm"
            onClick={() => onPause(activity.id)}
            disabled={busy}
          >
            <Pause size={13} />
            <span>Pause</span>
          </button>
        )}

        {!confirmDelete ? (
          <button
            type="button"
            className="gt-btn gt-btn--ghost gt-btn--sm gt-text-danger"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        ) : (
          <div className="gt-inline-confirm">
            <button
              type="button"
              className="gt-btn gt-btn--danger gt-btn--sm"
              onClick={() => onDelete(activity.id)}
              disabled={busy}
            >
              Confirm Delete
            </button>
            <button
              type="button"
              className="gt-btn gt-btn--ghost gt-btn--sm"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <section className="gt-section">
        <h3 className="gt-section-title">Activity Memory</h3>
        <div className="gt-card">
          <MemoryEditor
            activity={activity}
            onSave={(patch) => onSaveMemory(activity.id, patch)}
            busy={busy}
          />
        </div>
      </section>

      <section className="gt-section">
        <div className="gt-section-head">
          <h3 className="gt-section-title">
            Tabs ({activity.tabRefs?.length || 0})
          </h3>
          {(activity.tabRefs?.length || 0) >= 2 && (
            <button
              type="button"
              className="gt-link-btn"
              onClick={() => {
                setSplitMode((v) => !v);
                setSelectedForSplit([]);
              }}
            >
              <Split size={12} />
              <span>{splitMode ? 'Cancel Separate' : 'Separate Tabs'}</span>
            </button>
          )}
        </div>

        {splitMode && (
          <form className="gt-card gt-split-bar" onSubmit={handleSeparateSubmit}>
            <p className="gt-helper-text">
              Select tabs to split into a separate activity. Ghost Tab will remember not to group them together again.
            </p>
            <div className="gt-inline-form">
              <input
                type="text"
                value={splitName}
                onChange={(e) => setSplitName(e.target.value)}
                placeholder="New activity name (optional)"
              />
              <button
                type="submit"
                className="gt-btn gt-btn--primary gt-btn--sm"
                disabled={
                  busy ||
                  selectedForSplit.length === 0 ||
                  selectedForSplit.length >= (activity.tabRefs?.length || 0)
                }
              >
                Split ({selectedForSplit.length})
              </button>
            </div>
          </form>
        )}

        <div className="gt-tab-list">
          {activity.tabRefs?.length ? (
            activity.tabRefs.map((ref) => (
              <TabItem
                key={ref.nodeId || ref.cleanUrl}
                tab={ref}
                onFocus={onFocusTab}
                onRemove={
                  splitMode
                    ? null
                    : (id) => onRemoveTab(id, activity.id)
                }
                onAssign={splitMode ? null : onAssignTab}
                activities={otherActivities}
                selectable={splitMode}
                selected={selectedForSplit.includes(ref.nodeId || ref.cleanUrl)}
                onToggleSelect={toggleSplitSelection}
              />
            ))
          ) : (
            <div className="gt-empty-box">No tabs attached to this activity yet.</div>
          )}
        </div>
      </section>

      {unassignedTabs.length > 0 && (
        <section className="gt-section">
          <h3 className="gt-section-title">Add from Unassigned Open Tabs</h3>
          <div className="gt-add-list">
            {unassignedTabs.map((ut) => (
              <div key={ut.id} className="gt-add-row">
                <span className="gt-add-title" title={ut.url}>
                  {ut.title}
                </span>
                <button
                  type="button"
                  className="gt-btn gt-btn--ghost gt-btn--sm"
                  onClick={() => onAssignTab(ut.id, activity.id)}
                  disabled={busy}
                >
                  <Plus size={12} />
                  <span>Add</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {otherActivities.length > 0 && (
        <section className="gt-section">
          <h3 className="gt-section-title">
            <GitMerge size={13} /> Merge Activity
          </h3>
          <div className="gt-card gt-inline-form">
            <select
              aria-label="Merge into activity"
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
            >
              <option value="">Merge this into…</option>
              {otherActivities.map((oa) => (
                <option key={oa.id} value={oa.id}>
                  {oa.name} ({oa.tabRefs?.length || 0} tabs)
                </option>
              ))}
            </select>
            <button
              type="button"
              className="gt-btn gt-btn--ghost gt-btn--sm"
              disabled={busy || !mergeTargetId}
              onClick={handleMerge}
            >
              Merge
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
