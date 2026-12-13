import { sendBgMessage } from './database.js';

export const activityService = {
  getDashboardState() {
    return sendBgMessage('GET_DASHBOARD_STATE');
  },
  recomputeSuggestions() {
    return sendBgMessage('RECOMPUTE_SUGGESTIONS');
  },
  acceptSuggestion(suggestionId, customName = null) {
    return sendBgMessage('ACCEPT_SUGGESTION', { suggestionId, customName });
  },
  rejectSuggestion(suggestionId) {
    return sendBgMessage('REJECT_SUGGESTION', { suggestionId });
  },
  createActivity(payload) {
    return sendBgMessage('CREATE_ACTIVITY', { payload });
  },
  updateActivityMemory(activityId, patch) {
    return sendBgMessage('UPDATE_ACTIVITY_MEMORY', { activityId, patch });
  },
  mergeActivities(sourceId, targetId) {
    return sendBgMessage('MERGE_ACTIVITIES', { sourceId, targetId });
  },
  separateActivity(activityId, tabNodeIds, newName) {
    return sendBgMessage('SEPARATE_ACTIVITY', { activityId, tabNodeIds, newName });
  },
  pauseActivity(activityId) {
    return sendBgMessage('PAUSE_ACTIVITY', { activityId });
  },
  resumeActivity(activityId) {
    return sendBgMessage('RESUME_ACTIVITY', { activityId });
  },
  deleteActivity(activityId) {
    return sendBgMessage('DELETE_ACTIVITY', { activityId });
  },
  setPaused(paused) {
    return sendBgMessage('SET_PAUSED', { paused });
  },
  setTheme(theme) {
    return sendBgMessage('SET_THEME', { theme });
  },
  addExcludedDomain(domain) {
    return sendBgMessage('ADD_EXCLUDED_DOMAIN', { domain });
  },
  removeExcludedDomain(domain) {
    return sendBgMessage('REMOVE_EXCLUDED_DOMAIN', { domain });
  },
  wipeAllData() {
    return sendBgMessage('WIPE_ALL_DATA');
  }
};
