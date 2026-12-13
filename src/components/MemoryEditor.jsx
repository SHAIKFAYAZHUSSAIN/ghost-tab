import React, { useState, useEffect } from 'react';
import { Save, Check } from 'lucide-react';

export default function MemoryEditor({ activity, onSave, busy = false }) {
  const [name, setName] = useState(activity.name || '');
  const [purpose, setPurpose] = useState(activity.purpose || '');
  const [progress, setProgress] = useState(activity.progress || '');
  const [nextAction, setNextAction] = useState(activity.nextAction || '');
  const [notes, setNotes] = useState(activity.notes || '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(activity.name || '');
    setPurpose(activity.purpose || '');
    setProgress(activity.progress || '');
    setNextAction(activity.nextAction || '');
    setNotes(activity.notes || '');
  }, [activity.id, activity.updatedAt]);

  const dirty =
    name !== (activity.name || '') ||
    purpose !== (activity.purpose || '') ||
    progress !== (activity.progress || '') ||
    nextAction !== (activity.nextAction || '') ||
    notes !== (activity.notes || '');

  async function handleSubmit(e) {
    e.preventDefault();
    await onSave({ name, purpose, progress, nextAction, notes });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  }

  return (
    <form className="gt-memory-form" onSubmit={handleSubmit}>
      <div className="gt-field">
        <label htmlFor="gt-mem-name">Activity Name</label>
        <input
          id="gt-mem-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Machine Learning Research"
          required
        />
      </div>

      <div className="gt-field">
        <label htmlFor="gt-mem-purpose">Purpose</label>
        <input
          id="gt-mem-purpose"
          type="text"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="Why are you doing this activity?"
        />
      </div>

      <div className="gt-field">
        <label htmlFor="gt-mem-progress">Progress</label>
        <input
          id="gt-mem-progress"
          type="text"
          value={progress}
          onChange={(e) => setProgress(e.target.value)}
          placeholder="What have you completed so far?"
        />
      </div>

      <div className="gt-field">
        <label htmlFor="gt-mem-next">Next Action</label>
        <input
          id="gt-mem-next"
          type="text"
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          placeholder="Exact next step when you resume"
        />
      </div>

      <div className="gt-field">
        <label htmlFor="gt-mem-notes">Notes</label>
        <textarea
          id="gt-mem-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Key takeaways, blockers, or reminders…"
        />
      </div>

      <div className="gt-form-footer">
        <button
          type="submit"
          className="gt-btn gt-btn--primary gt-btn--sm"
          disabled={busy || !dirty}
        >
          {savedNotice ? <Check size={13} /> : <Save size={13} />}
          <span>{savedNotice ? 'Saved' : 'Save Memory'}</span>
        </button>
        {dirty && <span className="gt-unsaved-dot">Unsaved changes</span>}
      </div>
    </form>
  );
}
