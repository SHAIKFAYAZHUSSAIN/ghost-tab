import { sendBgMessage } from './database.js';

export const tabService = {
  focusTab(tab) {
    return sendBgMessage('FOCUS_TAB', { tab });
  },
  assignTab(tabNodeId, targetActivityId) {
    return sendBgMessage('ASSIGN_TAB', { tabNodeId, targetActivityId });
  },
  removeTab(tabNodeId, activityId) {
    return sendBgMessage('REMOVE_TAB', { tabNodeId, activityId });
  }
};
