import * as actionTypes from '@actions/actionTypes';

/**
 * Users blocked since the app started. The server already leaves blocked users
 * out of its responses (sab-moderation.php): this only updates the lists
 * loaded before the block, so it isn't persisted.
 */
const initialState = {blockedIds: []};

export default (state = initialState, action = {}) => {
  switch (action.type) {
    case actionTypes.USER_BLOCKED:
      return {blockedIds: [...state.blockedIds, action.id]};
    case actionTypes.USER_UNBLOCKED:
      return {blockedIds: state.blockedIds.filter(id => id !== action.id)};
    case actionTypes.LOGOUT:
      return initialState;
    default:
      return state;
  }
};
