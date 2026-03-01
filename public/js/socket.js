const socket = io();

export function getSocket() {
  return socket;
}

export function onStateUpdate(handler) {
  socket.on("state:update", handler);
}

export function onActionError(handler) {
  socket.on("action:error", handler);
}

export function onKicked(handler) {
  socket.on("kicked", handler);
}

export function onRoundResults(handler) {
  socket.on("round:results", handler);
}
