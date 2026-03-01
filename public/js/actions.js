import { getSocket } from "./socket.js";

const socket = getSocket();

export const actions = {
  createRoom(name) {
    socket.emit("host:create", { name });
  },
  joinRoom(name, code) {
    socket.emit("room:join", { name, code });
  },
  rename(name) {
    socket.emit("player:rename", { name });
  },
  kick(targetId) {
    socket.emit("host:kick", { targetId });
  },
  updateSettings(partial) {
    socket.emit("host:update-settings", partial);
  },
  startRound() {
    socket.emit("host:start-round");
  },
  startVoting() {
    socket.emit("host:start-voting");
  },
  vote(targetId) {
    socket.emit("player:vote", { targetId });
  },
  endRound() {
    socket.emit("host:end-round");
  }
};
