import * as actionTypes from './actionTypes';

/** Hides a user's content right away in the screens already loaded. */
export const onUserBlocked = id => ({
  type: actionTypes.USER_BLOCKED,
  id: String(id),
});

export const onUserUnblocked = id => ({
  type: actionTypes.USER_UNBLOCKED,
  id: String(id),
});
