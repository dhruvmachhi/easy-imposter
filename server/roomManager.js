import { customAlphabet } from "nanoid";
import { listCategoryNames, pickWordFromCategories } from "./categories.js";

const makeRoomCode = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);

function toPlayerPublic(player) {
  return {
    id: player.id,
    name: player.name,
    isHost: player.isHost,
    connected: player.connected,
    hasVoted: Boolean(player.voteTargetId)
  };
}

function toPlayerPrivate(player, room) {
  const isImposter = room.round?.imposterId === player.id;
  const word = room.round ? (isImposter ? null : room.round.word) : null;

  return {
    id: player.id,
    roomCode: room.code,
    name: player.name,
    isHost: player.isHost,
    role: isImposter ? "imposter" : room.round ? "player" : null,
    secretWord: word,
    category: room.settings.showCategoryHints && room.round ? room.round.category : null,
    phase: room.phase,
    voteTargetId: player.voteTargetId,
    canVote: room.settings.enableVoting && room.phase === "voting",
    selectedStarterId: room.round?.starterId ?? null
  };
}

function countVotes(room) {
  const totals = {};
  for (const player of room.players.values()) {
    if (!player.voteTargetId) continue;
    totals[player.voteTargetId] = (totals[player.voteTargetId] || 0) + 1;
  }
  return totals;
}

function allPlayersVoted(room) {
  if (room.phase !== "voting") return false;
  if (room.players.size < 2) return false;
  return Array.from(room.players.values()).every((player) => Boolean(player.voteTargetId));
}

export class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.playerToRoom = new Map();
    this.defaultCategories = listCategoryNames();
  }

  createRoom(hostPlayerId, hostName) {
    let code = makeRoomCode();
    while (this.rooms.has(code)) code = makeRoomCode();

    const player = {
      id: hostPlayerId,
      name: hostName.trim(),
      isHost: true,
      connected: true,
      voteTargetId: null
    };

    const room = {
      code,
      phase: "lobby",
      hostId: hostPlayerId,
      players: new Map([[hostPlayerId, player]]),
      settings: {
        categories: [...this.defaultCategories],
        showCategoryHints: true,
        enableVoting: true,
        chooseStarter: true
      },
      round: null,
      createdAt: Date.now()
    };

    this.rooms.set(code, room);
    this.playerToRoom.set(hostPlayerId, code);
    return room;
  }

  joinRoom(playerId, roomCode, playerName) {
    const code = roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error("Room not found.");
    }
    if (room.players.size >= 30) {
      throw new Error("Room is full.");
    }

    const existing = room.players.get(playerId);
    if (existing) {
      existing.connected = true;
      return room;
    }

    const player = {
      id: playerId,
      name: playerName.trim(),
      isHost: false,
      connected: true,
      voteTargetId: null
    };

    room.players.set(playerId, player);
    this.playerToRoom.set(playerId, code);
    return room;
  }

  removePlayerById(playerId) {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) return null;
    if (!room.players.has(playerId)) return room;

    room.players.delete(playerId);
    this.playerToRoom.delete(playerId);

    if (room.round?.imposterId === playerId) {
      room.round.imposterId = null;
    }

    if (room.round?.starterId === playerId) {
      room.round.starterId = null;
    }

    for (const player of room.players.values()) {
      if (player.voteTargetId === playerId) {
        player.voteTargetId = null;
      }
    }

    if (room.hostId === playerId) {
      const nextHost = room.players.values().next().value || null;
      if (nextHost) {
        nextHost.isHost = true;
        room.hostId = nextHost.id;
      } else {
        room.hostId = null;
      }
    }

    return room;
  }

  disconnectPlayer(playerId) {
    return this.removePlayerById(playerId);
  }

  renamePlayer(playerId, name) {
    const room = this.getRoomByPlayerId(playerId);
    const player = room?.players.get(playerId);
    if (!room || !player) throw new Error("Player not found.");
    player.name = name.trim();
    return room;
  }

  kickPlayer(hostId, targetId) {
    const room = this.getRoomByPlayerId(hostId);
    if (!room) throw new Error("Room not found.");
    if (room.hostId !== hostId) throw new Error("Only host can kick players.");
    if (hostId === targetId) throw new Error("Host cannot kick themselves.");

    const target = room.players.get(targetId);
    if (!target) throw new Error("Player not found.");
    return this.removePlayerById(targetId);
  }

  updateSettings(hostId, partialSettings) {
    const room = this.getRoomByPlayerId(hostId);
    if (!room) throw new Error("Room not found.");
    if (room.hostId !== hostId) throw new Error("Only host can change settings.");

    if (Array.isArray(partialSettings.categories)) {
      const valid = partialSettings.categories.filter((c) => this.defaultCategories.includes(c));
      if (!valid.length) throw new Error("Select at least one category.");
      room.settings.categories = valid;
    }

    if (typeof partialSettings.showCategoryHints === "boolean") {
      room.settings.showCategoryHints = partialSettings.showCategoryHints;
    }

    if (typeof partialSettings.enableVoting === "boolean") {
      room.settings.enableVoting = partialSettings.enableVoting;
      if (!partialSettings.enableVoting) {
        room.phase = room.round ? "round" : "lobby";
        for (const p of room.players.values()) p.voteTargetId = null;
      }
    }

    if (typeof partialSettings.chooseStarter === "boolean") {
      room.settings.chooseStarter = partialSettings.chooseStarter;
    }

    return room;
  }

  startRound(hostId) {
    const room = this.getRoomByPlayerId(hostId);
    if (!room) throw new Error("Room not found.");
    if (room.hostId !== hostId) throw new Error("Only host can start the game.");
    if (room.players.size < 3) throw new Error("Need at least 3 players to start.");

    const { category, word } = pickWordFromCategories(room.settings.categories);
    const players = Array.from(room.players.values());
    const imposter = players[Math.floor(Math.random() * players.length)];
    const starter = room.settings.chooseStarter
      ? players[Math.floor(Math.random() * players.length)]
      : null;

    room.phase = "round";
    room.round = {
      imposterId: imposter.id,
      category,
      word,
      starterId: starter?.id ?? null,
      startedAt: Date.now(),
      votingStartedAt: null,
      votesFinalized: false
    };

    for (const p of room.players.values()) {
      p.voteTargetId = null;
    }

    return room;
  }

  startVoting(hostId) {
    const room = this.getRoomByPlayerId(hostId);
    if (!room) throw new Error("Room not found.");
    if (room.hostId !== hostId) throw new Error("Only host can start voting.");
    if (room.phase !== "round") throw new Error("Round must be active first.");
    if (!room.settings.enableVoting) throw new Error("Voting is disabled.");

    room.phase = "voting";
    if (room.round) {
      room.round.votingStartedAt = Date.now();
    }
    for (const p of room.players.values()) {
      p.voteTargetId = null;
    }

    return room;
  }

  submitVote(playerId, targetId) {
    const room = this.getRoomByPlayerId(playerId);
    if (!room) throw new Error("Room not found.");
    if (room.phase !== "voting") throw new Error("Voting is not active.");
    if (!room.settings.enableVoting) throw new Error("Voting is disabled.");

    const player = room.players.get(playerId);
    if (!player) throw new Error("Player not found.");

    if (!room.players.has(targetId)) {
      throw new Error("Vote target not found.");
    }

    if (targetId === playerId) {
      throw new Error("You cannot vote for yourself.");
    }

    player.voteTargetId = targetId;
    return { room, allVoted: allPlayersVoted(room) };
  }

  endRoundByRoomCode(code) {
    const room = this.rooms.get(code);
    if (!room) throw new Error("Room not found.");

    const voteTotals = countVotes(room);
    const results = {
      imposterId: room.round?.imposterId ?? null,
      imposterName: room.round?.imposterId ? room.players.get(room.round.imposterId)?.name ?? "Unknown" : "Unknown",
      voteTotals
    };

    room.phase = "lobby";
    room.round = null;
    for (const p of room.players.values()) {
      p.voteTargetId = null;
    }

    return { room, results };
  }

  endRound(hostId) {
    const room = this.getRoomByPlayerId(hostId);
    if (!room) throw new Error("Room not found.");
    if (room.hostId !== hostId) throw new Error("Only host can end round.");

    const voteTotals = countVotes(room);

    const results = {
      imposterId: room.round?.imposterId ?? null,
      imposterName: room.round?.imposterId ? room.players.get(room.round.imposterId)?.name ?? "Unknown" : "Unknown",
      voteTotals
    };

    room.phase = "lobby";
    room.round = null;
    for (const p of room.players.values()) {
      p.voteTargetId = null;
    }

    return { room, results };
  }

  maybeCleanupRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;

    if (room.players.size > 0) return;

    this.rooms.delete(code);
  }

  getRoomByPlayerId(playerId) {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    return this.rooms.get(code) || null;
  }

  snapshotForRoom(room) {
    return {
      code: room.code,
      phase: room.phase,
      hostId: room.hostId,
      settings: room.settings,
      round: room.round
        ? {
            category: room.settings.showCategoryHints ? room.round.category : null,
            starterId: room.round.starterId,
            startedAt: room.round.startedAt,
            votingStartedAt: room.round.votingStartedAt
          }
        : null,
      players: Array.from(room.players.values()).map(toPlayerPublic)
    };
  }

  snapshotForPlayer(playerId) {
    const room = this.getRoomByPlayerId(playerId);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    return {
      room: this.snapshotForRoom(room),
      self: toPlayerPrivate(player, room),
      categories: this.defaultCategories
    };
  }
}
