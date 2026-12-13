import React from 'react';
import { ExternalLink, ArrowRightLeft, X, Plus } from 'lucide-react';

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export default function TabItem({
  tab,
  onFocus,
  onRemove,
  onAssign,
  activities = [],
  selectable = false,
  selected = false,
  onToggleSelect,
  hint = null
}) {
  const domain = tab.domain || getDomain(tab.url);
  const letter = (domain || tab.title || '?').charAt(0).toUpperCase();

  return (
    <div className={`gt-tab-item ${selected ? 'is-selected' : ''}`}>
      {selectable && (
        <input
          type="checkbox"
          className="gt-checkbox"
          checked={selected}
          onChange={() => onToggleSelect?.(tab.nodeId || tab.id)}
          aria-label={`Select ${tab.title}`}
        />
      )}

      <button
        type="button"
        className="gt-tab-main"
        onClick={() => onFocus?.(tab)}
        title={tab.url}
      >
        <span className="gt-favicon-wrap" aria-hidden="true">
          {tab.favIconUrl && !tab.favIconUrl.startsWith('chrome://') ? (
            <img
              src={tab.favIconUrl}
              alt=""
              className="gt-favicon"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const fallback = e.currentTarget.nextElementSibling;
                if (fallback) fallback.style.display = 'flex';
              }}
            />
          ) : null}
          <span
            className="gt-favicon-fallback"
            style={{
              display:
                tab.favIconUrl && !tab.favIconUrl.startsWith('chrome://') ? 'none' : 'flex'
            }}
          >
            {letter}
          </span>
        </span>

        <span className="gt-tab-text">
          <span className="gt-tab-title">{tab.title || tab.url || 'Untitled Tab'}</span>
          <span className="gt-tab-meta">
            <span className={`gt-dot ${tab.isOpen ? 'is-open' : 'is-saved'}`} />
            <span>{domain || 'local'}</span>
            <span>·</span>
            <span>{tab.isOpen ? 'Open' : 'Saved'}</span>
          </span>
        </span>
        <ExternalLink size={13} className="gt-tab-open-icon" />
      </button>

      <div className="gt-tab-actions">
        {hint && onAssign && (
          <button
            type="button"
            className="gt-chip-btn"
            onClick={() => onAssign(tab.id || tab.nodeId, hint.activityId)}
            title={`Assign to ${hint.activityName} (match ${(hint.confidence * 100).toFixed(0)}%)`}
          >
            <Plus size={12} />
            <span>{hint.activityName}</span>
          </button>
        )}

        {onAssign && activities.length > 0 && (
          <div className="gt-select-wrap" title="Move tab to activity">
            <ArrowRightLeft size={12} className="gt-select-icon" />
            <select
              aria-label={`Assign ${tab.title} to activity`}
              value=""
              onChange={(e) => {
                if (e.target.value) onAssign(tab.nodeId || tab.id, e.target.value);
              }}
            >
              <option value="">Move…</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {onRemove && (
          <button
            type="button"
            className="gt-icon-btn gt-icon-btn--danger"
            onClick={() => onRemove(tab.nodeId || tab.id)}
            title="Remove from activity"
            aria-label={`Remove ${tab.title}`}
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
