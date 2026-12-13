/**
 * Ghost Tab — Extension Runtime Bridge & Storage Subscription
 */

export async function sendBgMessage(type, payload = {}) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
    throw new Error('Chrome extension runtime unavailable');
  }
  const response = await chrome.runtime.sendMessage({ type, ...payload });
  if (!response || !response.ok) {
    throw new Error(response?.error || `Request failed: ${type}`);
  }
  return response.data;
}

export function subscribeToStateChanges(callback) {
  if (typeof chrome === 'undefined' || !chrome.storage?.onChanged) {
    return () => {};
  }
  const listener = (changes, area) => {
    if (area === 'local' && (changes.uiRevision || changes.paused || changes.theme || changes.excludedDomains)) {
      callback(changes);
    }
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
