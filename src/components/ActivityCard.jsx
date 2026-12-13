import React from 'react';
import { Play, Pause, ChevronRight, Clock, Layers } from 'lucide-react';
import { formatRelativeTime } from '../services/database.js';

export default function ActivityCard({
  activity,
  onOpen,
  onResume,
  onPause,
  busy = false
}) {
  const totalTabs = activity.tabRefs?.length || 0;
  const openTabs = activity.openTabCount ?? 0;

  return (
    <article className="gt-card gt-activity-card" data-activity-id={activity.id}>
      <div className="gt-card-top">
        <button
          type="button"
          className="gt-card-title-btn"
          onClick={() => onOpen(activity.id)}
        >
          <span className="gt-card-title">{activity.name}</span>
          <ChevronRight size={15} className="gt-chevron" />
        </button>

        <span className={`gt-badge ${activity.status === 'paused' ? 'is-paused' : 'is-active'}`}>
          {activity.status === 'paused' ? 'Paused' : 'Active'}
        </span>
      </div>

      <div className="gt-card-stats">
        <span>
          <Layers size={12} /> {totalTabs} {totalTabs === 1 ? 'tab' : 'tabs'}
          {openTabs > 0 ? ` (${openTabs} open)` : ' (all closed)'}
        </span>
        <span>
          <Clock size={12} /> {formatRelativeTime(activity.lastActiveAt)}
        </span>
      </div>

      {activity.purpose ? (
        <p className="gt-card-purpose">{activity.purpose}</p>
      ) : (
        <p className="gt-card-muted">No purpose saved yet — open details to add context.</p>
      )}

      {(activity.progress || activity.nextAction) && (
        <div className="gt-memory-preview">
          {activity.progress && (
            <div className="gt-memory-line">
              <span className="gt-label">Progress:</span>
              <span>{activity.progress}</span>
            </div>
          )}
          {activity.nextAction && (
            <div className="gt-memory-line">
              <span className="gt-label">Next:</span>
              <span>{activity.nextAction}</span>
            </div>
          )}
        </div>
      )}

      <div className="gt-card-actions">
        <button
          type="button"
          className="gt-btn gt-btn--primary gt-btn--sm"
          onClick={() => onResume(activity.id)}
          disabled={busy}
        >
          <Play size={13} />
          <span>Resume Activity</span>
        </button>

        <button
          type="button"
          className="gt-btn gt-btn--ghost gt-btn--sm"
          onClick={() => onOpen(activity.id)}
        >
          Details
        </button>

        {activity.status === 'active' && (
          <button
            type="button"
            className="gt-icon-btn"
            onClick={() => onPause(activity.id)}
            title="Pause activity"
            aria-label={`Pause ${activity.name}`}
          >
            <Pause size={14} />
          </button>
        )}
      </div>
    </article>
  );
}
