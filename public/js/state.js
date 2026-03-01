export const appState = {
  categories: [],
  room: null,
  self: null,
  lastResults: null
};

export function setServerState(payload) {
  appState.categories = payload?.categories || [];
  appState.room = payload?.room || null;
  appState.self = payload?.self || null;
}

export function clearState() {
  appState.room = null;
  appState.self = null;
  appState.lastResults = null;
}
