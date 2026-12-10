import { randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { matches, matchMoves, matchPlayers, userStats, type Database } from "@sequence/db";
import {
  createMatchState,
  discardDeadCard,
  GameRuleError,
  playCard,
  sanitizeStateForPlayer,
  type InternalGameState,
} from "@sequence/game-engine";
import {
  DiscardDeadCardPayloadSchema,
  PlayCardPayloadSchema,
  type CardCode,
} from "@sequence/shared-types";
import { verifySessionToken } from "../auth/jwt.js";
import { env } from "../config.js";

const MAX_ACTIVE_MATCHES_PER_USER = 5;

interface PendingInvite {
  inviteId: string;
  fromUserId: string;
  fromUsername: string;
  toUserId: string;
  createdAt: number;
}

interface ActiveRoom {
  state: InternalGameState;
  moveCount: number;
  rematchVotes: Set<string>;
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function createRealtimeServer(httpServer: HttpServer, db: Database) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.WEB_ORIGIN,
      credentials: true,
    },
  });

  // userId -> Set<socketId>
  const userSockets = new Map<string, Set<string>>();
  // matchId -> ActiveRoom
  const activeRooms = new Map<string, ActiveRoom>();
  // userId -> most recent active matchId
  const userActiveMatch = new Map<string, string>();
  // inviteId -> PendingInvite
  const pendingInvites = new Map<string, PendingInvite>();

  function isUserOnline(userId: string): boolean {
    return (userSockets.get(userId)?.size ?? 0) > 0;
  }

  function isUserInGame(userId: string): boolean {
    return userActiveMatch.has(userId);
  }

  function getActiveMatchId(userId: string): string | null {
    const matchId = userActiveMatch.get(userId);
    if (!matchId) return null;
    const room = activeRooms.get(matchId);
    if (!room || room.state.status !== "active") return null;
    return matchId;
  }

  function emitToUser(userId: string, event: string, payload: unknown) {
    const sockets = userSockets.get(userId);
    if (!sockets) return;
    for (const sid of sockets) {
      io.to(sid).emit(event, payload);
    }
  }

  function broadcastGameState(room: ActiveRoom) {
    for (const player of room.state.players) {
      emitToUser(player.userId, "match:state", sanitizeStateForPlayer(room.state, player.userId));
    }
  }

  async function loadRoomFromDb(matchId: string): Promise<ActiveRoom | null> {
    const existing = activeRooms.get(matchId);
    if (existing) return existing;

    const [row] = await db
      .select({
        id: matches.id,
        status: matches.status,
        stateJson: matches.stateJson,
      })
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!row || !row.stateJson) return null;

    const restoredState = row.stateJson as InternalGameState;
    for (const p of restoredState.players) {
      p.connected = isUserOnline(p.userId);
    }

    const room: ActiveRoom = {
      state: restoredState,
      moveCount: 0,
      rematchVotes: new Set(),
    };
    activeRooms.set(matchId, room);
    return room;
  }

  async function pruneOldActiveMatchesForUser(
    tx: Parameters<Parameters<Database["transaction"]>[0]>[0],
    userId: string
  ) {
    const participations = await tx
      .select({
        matchId: matches.id,
        startedAt: matches.startedAt,
      })
      .from(matchPlayers)
      .innerJoin(matches, eq(matchPlayers.matchId, matches.id))
      .where(and(eq(matchPlayers.userId, userId), eq(matches.status, "active")))
      .orderBy(asc(matches.startedAt));

    const excess = participations.length - (MAX_ACTIVE_MATCHES_PER_USER - 1);
    if (excess > 0) {
      const toDeleteIds = participations.slice(0, excess).map((r) => r.matchId);
      await tx.delete(matches).where(inArray(matches.id, toDeleteIds));
      for (const oldId of toDeleteIds) {
        activeRooms.delete(oldId);
      }
    }
  }

  async function persistFinishedMatch(room: ActiveRoom) {
    const { state } = room;
    const winnerPlayer =
      state.winnerTeamIndex !== null
        ? state.players.find((p) => p.teamIndex === state.winnerTeamIndex)
        : undefined;

    await db.transaction(async (tx) => {
      await tx
        .update(matches)
        .set({
          status: state.status,
          winnerUserId: winnerPlayer?.userId ?? null,
          finishReason: state.finishReason,
          stateJson: state,
          endedAt: new Date(),
        })
        .where(eq(matches.id, state.matchId));

      for (const p of state.players) {
        const isWinner = state.winnerTeamIndex !== null && p.teamIndex === state.winnerTeamIndex;
        const seqCount = state.completedSequences.filter((s) => s.teamIndex === p.teamIndex).length;

        await tx
          .update(matchPlayers)
          .set({
            isWinner,
            sequencesCompleted: seqCount,
          })
          .where(and(eq(matchPlayers.matchId, state.matchId), eq(matchPlayers.userId, p.userId)));

        if (state.finishReason === "draw") {
          await tx
            .update(userStats)
            .set({
              gamesPlayed: sql`${userStats.gamesPlayed} + 1`,
              gamesDrawn: sql`${userStats.gamesDrawn} + 1`,
              currentStreak: 0,
              updatedAt: new Date(),
            })
            .where(eq(userStats.userId, p.userId));
        } else if (isWinner) {
          await tx
            .update(userStats)
            .set({
              gamesPlayed: sql`${userStats.gamesPlayed} + 1`,
              gamesWon: sql`${userStats.gamesWon} + 1`,
              currentStreak: sql`${userStats.currentStreak} + 1`,
              bestStreak: sql`GREATEST(${userStats.bestStreak}, ${userStats.currentStreak} + 1)`,
              updatedAt: new Date(),
            })
            .where(eq(userStats.userId, p.userId));
        } else {
          await tx
            .update(userStats)
            .set({
              gamesPlayed: sql`${userStats.gamesPlayed} + 1`,
              gamesLost: sql`${userStats.gamesLost} + 1`,
              currentStreak: 0,
              updatedAt: new Date(),
            })
            .where(eq(userStats.userId, p.userId));
        }
      }
    });
  }

  async function startNew1v1Match(
    playerA: { userId: string; username: string },
    playerB: { userId: string; username: string }
  ): Promise<ActiveRoom> {
    const matchId = randomUUID();
    const state = createMatchState({
      matchId,
      mode: "1v1",
      players: [
        {
          userId: playerA.userId,
          username: playerA.username,
          seatIndex: 0,
          teamIndex: 0,
          chipColor: "blue",
        },
        {
          userId: playerB.userId,
          username: playerB.username,
          seatIndex: 1,
          teamIndex: 1,
          chipColor: "green",
        },
      ],
      startingTurnIndex: Math.random() < 0.5 ? 0 : 1,
    });

    await db.transaction(async (tx) => {
      // Enforce max 5 unfinished matches per player (delete oldest if >= 5)
      await pruneOldActiveMatchesForUser(tx, playerA.userId);
      await pruneOldActiveMatchesForUser(tx, playerB.userId);

      await tx.insert(matches).values({
        id: matchId,
        mode: "1v1",
        status: "active",
        stateJson: state,
      });
      for (const p of state.players) {
        await tx.insert(matchPlayers).values({
          matchId,
          userId: p.userId,
          seatIndex: p.seatIndex,
          teamIndex: p.teamIndex,
          chipColor: p.chipColor,
        });
      }
    });

    const room: ActiveRoom = { state, moveCount: 0, rematchVotes: new Set() };
    activeRooms.set(matchId, room);
    userActiveMatch.set(playerA.userId, matchId);
    userActiveMatch.set(playerB.userId, matchId);

    return room;
  }

  // Authenticate every Socket.IO handshake using HTTP-only cookie
  io.use(async (socket, next) => {
    const cookies = parseCookieHeader(socket.handshake.headers.cookie);
    const token = cookies[env.COOKIE_NAME];
    if (!token) {
      return next(new Error("UNAUTHORIZED"));
    }
    const session = await verifySessionToken(token);
    if (!session) {
      return next(new Error("UNAUTHORIZED"));
    }
    socket.data.userId = session.userId;
    socket.data.username = session.username;
    next();
  });

  io.on("connection", (socket: Socket) => {
    const userId = socket.data.userId as string;
    const username = socket.data.username as string;

    const wasOffline = !isUserOnline(userId);
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId)!.add(socket.id);

    if (wasOffline) {
      io.emit("presence:changed", { userId, online: true });
    }

    // Rejoin active match if reconnecting
    const existingMatchId = userActiveMatch.get(userId);
    if (existingMatchId) {
      const room = activeRooms.get(existingMatchId);
      if (room && room.state.status === "active") {
        const player = room.state.players.find((p) => p.userId === userId);
        if (player) {
          player.connected = true;
          broadcastGameState(room);
        }
      }
    }

    socket.on("invite:send", (rawPayload: unknown) => {
      const parsed = z.object({ toUserId: z.string().uuid() }).safeParse(rawPayload);
      if (!parsed.success) return;
      const { toUserId } = parsed.data;

      if (toUserId === userId || !isUserOnline(toUserId)) {
        socket.emit("invite:error", { message: "El jugador no está en línea en este momento." });
        return;
      }

      const inviteId = randomUUID();
      const invite: PendingInvite = {
        inviteId,
        fromUserId: userId,
        fromUsername: username,
        toUserId,
        createdAt: Date.now(),
      };
      pendingInvites.set(inviteId, invite);
      emitToUser(toUserId, "invite:received", invite);
    });

    socket.on("invite:respond", async (rawPayload: unknown) => {
      const parsed = z
        .object({ inviteId: z.string().uuid(), accept: z.boolean() })
        .safeParse(rawPayload);
      if (!parsed.success) return;

      const invite = pendingInvites.get(parsed.data.inviteId);
      if (!invite || invite.toUserId !== userId) return;
      pendingInvites.delete(invite.inviteId);

      if (!parsed.data.accept) {
        emitToUser(invite.fromUserId, "invite:declined", { byUsername: username });
        return;
      }

      try {
        const room = await startNew1v1Match(
          { userId: invite.fromUserId, username: invite.fromUsername },
          { userId, username }
        );
        emitToUser(invite.fromUserId, "match:started", { matchId: room.state.matchId });
        emitToUser(userId, "match:started", { matchId: room.state.matchId });
        broadcastGameState(room);
        io.emit("presence:changed", { userId: invite.fromUserId, online: true });
        io.emit("presence:changed", { userId, online: true });
      } catch {
        socket.emit("invite:error", { message: "No se pudo crear la partida. Intenta de nuevo." });
      }
    });

    socket.on("match:join", async (rawPayload: unknown) => {
      const parsed = z.object({ matchId: z.string().uuid() }).safeParse(rawPayload);
      if (!parsed.success) return;

      try {
        const room = await loadRoomFromDb(parsed.data.matchId);
        if (!room) {
          socket.emit("match:error", {
            code: "MATCH_NOT_FOUND",
            message: "Esta partida ya no existe o fue eliminada.",
          });
          return;
        }
        const player = room.state.players.find((p) => p.userId === userId);
        if (!player) return;

        player.connected = true;
        if (room.state.status === "active") {
          userActiveMatch.set(userId, room.state.matchId);
        }
        broadcastGameState(room);
      } catch {
        socket.emit("match:error", {
          code: "SERVER_ERROR",
          message: "No se pudo cargar la partida.",
        });
      }
    });

    socket.on("match:play_card", async (rawPayload: unknown) => {
      const parsed = PlayCardPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("match:error", { code: "VALIDATION_ERROR", message: "Jugada inválida." });
        return;
      }
      const { matchId, card, row, col } = parsed.data;
      const room = await loadRoomFromDb(matchId);
      if (!room) return;

      try {
        const nextState = playCard(room.state, userId, card as CardCode, row, col);
        room.state = nextState;
        room.moveCount += 1;

        await db.transaction(async (tx) => {
          await tx.insert(matchMoves).values({
            matchId,
            moveNumber: room.moveCount,
            playerId: userId,
            actionType: nextState.lastMove?.action ?? "play",
            cardCode: card,
            targetRow: row,
            targetCol: col,
          });
          await tx
            .update(matches)
            .set({ stateJson: nextState })
            .where(eq(matches.id, matchId));
        });

        broadcastGameState(room);

        if (nextState.status === "finished") {
          await persistFinishedMatch(room);
          for (const p of nextState.players) {
            if (userActiveMatch.get(p.userId) === matchId) {
              userActiveMatch.delete(p.userId);
            }
          }
        }
      } catch (err) {
        if (err instanceof GameRuleError) {
          socket.emit("match:error", { code: err.code, message: err.message });
        } else {
          socket.emit("match:error", {
            code: "SERVER_ERROR",
            message: "Error inesperado del servidor.",
          });
        }
      }
    });

    socket.on("match:discard_dead", async (rawPayload: unknown) => {
      const parsed = DiscardDeadCardPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("match:error", { code: "VALIDATION_ERROR", message: "Carta inválida." });
        return;
      }
      const { matchId, card } = parsed.data;
      const room = await loadRoomFromDb(matchId);
      if (!room) return;

      try {
        const nextState = discardDeadCard(room.state, userId, card as CardCode);
        room.state = nextState;
        room.moveCount += 1;

        await db.transaction(async (tx) => {
          await tx.insert(matchMoves).values({
            matchId,
            moveNumber: room.moveCount,
            playerId: userId,
            actionType: "dead_discard",
            cardCode: card,
          });
          await tx
            .update(matches)
            .set({ stateJson: nextState })
            .where(eq(matches.id, matchId));
        });

        broadcastGameState(room);
      } catch (err) {
        if (err instanceof GameRuleError) {
          socket.emit("match:error", { code: err.code, message: err.message });
        } else {
          socket.emit("match:error", {
            code: "SERVER_ERROR",
            message: "Error al descartar carta muerta.",
          });
        }
      }
    });

    socket.on("match:forfeit", async (rawPayload: unknown) => {
      const parsed = z.object({ matchId: z.string().uuid() }).safeParse(rawPayload);
      if (!parsed.success) return;
      const room = await loadRoomFromDb(parsed.data.matchId);
      if (!room || room.state.status !== "active") return;

      const forfeiter = room.state.players.find((p) => p.userId === userId);
      const opponent = room.state.players.find((p) => p.userId !== userId);
      if (!forfeiter || !opponent) return;

      try {
        room.state.status = "finished";
        room.state.winnerTeamIndex = opponent.teamIndex;
        room.state.finishReason = "forfeit";

        broadcastGameState(room);
        await persistFinishedMatch(room);
        for (const p of room.state.players) {
          if (userActiveMatch.get(p.userId) === parsed.data.matchId) {
            userActiveMatch.delete(p.userId);
          }
        }
      } catch {
        socket.emit("match:error", {
          code: "SERVER_ERROR",
          message: "No se pudo guardar la rendición.",
        });
      }
    });

    socket.on("match:rematch", async (rawPayload: unknown) => {
      const parsed = z.object({ matchId: z.string().uuid() }).safeParse(rawPayload);
      if (!parsed.success) return;
      const room = await loadRoomFromDb(parsed.data.matchId);
      if (!room || room.state.status !== "finished") return;

      room.rematchVotes.add(userId);
      for (const p of room.state.players) {
        emitToUser(p.userId, "match:rematch_status", {
          matchId: room.state.matchId,
          votes: Array.from(room.rematchVotes),
        });
      }

      if (room.rematchVotes.size === room.state.players.length) {
        const [p0, p1] = room.state.players;
        if (!p0 || !p1) return;
        try {
          const newRoom = await startNew1v1Match(
            { userId: p0.userId, username: p0.username },
            { userId: p1.userId, username: p1.username }
          );
          emitToUser(p0.userId, "match:started", { matchId: newRoom.state.matchId });
          emitToUser(p1.userId, "match:started", { matchId: newRoom.state.matchId });
          broadcastGameState(newRoom);
        } catch {
          socket.emit("match:error", {
            code: "SERVER_ERROR",
            message: "No se pudo iniciar la revancha.",
          });
        }
      }
    });

    socket.on("disconnect", () => {
      const set = userSockets.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          userSockets.delete(userId);
          io.emit("presence:changed", { userId, online: false });
          const mId = userActiveMatch.get(userId);
          if (mId) {
            const room = activeRooms.get(mId);
            if (room && room.state.status === "active") {
              const player = room.state.players.find((p) => p.userId === userId);
              if (player) {
                player.connected = false;
                broadcastGameState(room);
              }
            }
          }
        }
      }
    });
  });

  return { io, isUserOnline, isUserInGame, getActiveMatchId, notifyUser: emitToUser };
}
