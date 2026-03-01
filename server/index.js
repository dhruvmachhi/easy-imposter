import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import { RoomManager } from "./roomManager.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const roomManager = new RoomManager();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

function emitRoomState(room) {
  for (const player of room.players.values()) {
    const snapshot = roomManager.snapshotForPlayer(player.id);
    io.to(player.id).emit("state:update", snapshot);
  }
}

function emitError(socket, message) {
  socket.emit("action:error", { message });
}

io.on("connection", (socket) => {
  socket.join(socket.id);

  socket.on("host:create", ({ name }) => {
    try {
      if (!name?.trim()) throw new Error("Enter your name.");
      const room = roomManager.createRoom(socket.id, name);
      socket.join(room.code);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("room:join", ({ name, code }) => {
    try {
      if (!name?.trim()) throw new Error("Enter your name.");
      if (!code?.trim()) throw new Error("Enter room code.");

      const room = roomManager.joinRoom(socket.id, code, name);
      socket.join(room.code);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("player:rename", ({ name }) => {
    try {
      if (!name?.trim()) throw new Error("Name cannot be empty.");
      const room = roomManager.renamePlayer(socket.id, name);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("host:kick", ({ targetId }) => {
    try {
      const room = roomManager.kickPlayer(socket.id, targetId);
      io.to(targetId).emit("kicked", { message: "You were removed by the host." });
      io.sockets.sockets.get(targetId)?.leave(room.code);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("host:update-settings", (partialSettings) => {
    try {
      const room = roomManager.updateSettings(socket.id, partialSettings);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("host:start-round", () => {
    try {
      const room = roomManager.startRound(socket.id);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("host:start-voting", () => {
    try {
      const room = roomManager.startVoting(socket.id);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("player:vote", ({ targetId }) => {
    try {
      const { room, allVoted } = roomManager.submitVote(socket.id, targetId);
      if (allVoted) {
        const { room: resetRoom, results } = roomManager.endRoundByRoomCode(room.code);
        io.to(resetRoom.code).emit("round:results", results);
        emitRoomState(resetRoom);
        return;
      }

      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("host:end-round", () => {
    try {
      const { room, results } = roomManager.endRound(socket.id);
      io.to(room.code).emit("round:results", results);
      emitRoomState(room);
    } catch (err) {
      emitError(socket, err.message);
    }
  });

  socket.on("disconnect", () => {
    const room = roomManager.disconnectPlayer(socket.id);
    if (!room) return;

    emitRoomState(room);
    roomManager.maybeCleanupRoom(room.code);
  });
});

server.listen(PORT, () => {
  console.log(`Imposter server listening on http://localhost:${PORT}`);
});
