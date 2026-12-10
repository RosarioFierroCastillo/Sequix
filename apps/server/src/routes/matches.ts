import { and, desc, eq, inArray, ne } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { matches, matchPlayers, users, type Database } from "@sequence/db";
import type { InternalGameState } from "@sequence/game-engine";
import { requireAuth } from "../auth/middleware.js";

export function registerMatchHistoryRoutes(app: FastifyInstance, db: Database) {
  // List up to 5 unfinished (active) matches for the authenticated user
  app.get("/matches/active", { preHandler: [requireAuth] }, async (request) => {
    const me = request.sessionUser!.userId;

    const myActiveRows = await db
      .select({
        id: matches.id,
        mode: matches.mode,
        startedAt: matches.startedAt,
        stateJson: matches.stateJson,
      })
      .from(matchPlayers)
      .innerJoin(matches, eq(matchPlayers.matchId, matches.id))
      .where(and(eq(matchPlayers.userId, me), eq(matches.status, "active")))
      .orderBy(desc(matches.startedAt))
      .limit(5);

    if (myActiveRows.length === 0) {
      return { matches: [] };
    }

    const matchIds = myActiveRows.map((m) => m.id);
    const allPlayers = await db
      .select({
        matchId: matchPlayers.matchId,
        userId: matchPlayers.userId,
        username: users.username,
        avatarColor: users.avatarColor,
        teamIndex: matchPlayers.teamIndex,
      })
      .from(matchPlayers)
      .innerJoin(users, eq(matchPlayers.userId, users.id))
      .where(inArray(matchPlayers.matchId, matchIds));

    const active = myActiveRows.map((m) => {
      const players = allPlayers.filter((p) => p.matchId === m.id);
      const myP = players.find((p) => p.userId === me);
      const oppP = players.find((p) => p.userId !== me);

      const snapshot = m.stateJson as InternalGameState | null;
      const currentTurnUserId = snapshot?.players[snapshot.currentTurnIndex]?.userId ?? null;
      const mySequences = snapshot
        ? snapshot.completedSequences.filter((s) => s.teamIndex === myP?.teamIndex).length
        : 0;
      const opponentSequences = snapshot
        ? snapshot.completedSequences.filter((s) => s.teamIndex === oppP?.teamIndex).length
        : 0;

      return {
        id: m.id,
        mode: m.mode,
        startedAt: m.startedAt,
        opponent: oppP
          ? { userId: oppP.userId, username: oppP.username, avatarColor: oppP.avatarColor }
          : null,
        isMyTurn: currentTurnUserId === me,
        mySequences,
        opponentSequences,
      };
    });

    return { matches: active };
  });

  // List finished matches history
  app.get("/matches/history", { preHandler: [requireAuth] }, async (request) => {
    const me = request.sessionUser!.userId;

    const myParticipations = await db
      .select({
        matchId: matchPlayers.matchId,
      })
      .from(matchPlayers)
      .where(eq(matchPlayers.userId, me));

    if (myParticipations.length === 0) {
      return { matches: [] };
    }

    const matchIds = myParticipations.map((p) => p.matchId);
    const matchRows = await db
      .select({
        id: matches.id,
        mode: matches.mode,
        status: matches.status,
        finishReason: matches.finishReason,
        startedAt: matches.startedAt,
        endedAt: matches.endedAt,
      })
      .from(matches)
      .where(and(inArray(matches.id, matchIds), ne(matches.status, "active")))
      .orderBy(desc(matches.startedAt))
      .limit(30);

    if (matchRows.length === 0) {
      return { matches: [] };
    }

    const finishedIds = matchRows.map((m) => m.id);
    const allPlayers = await db
      .select({
        matchId: matchPlayers.matchId,
        userId: matchPlayers.userId,
        username: users.username,
        isWinner: matchPlayers.isWinner,
        sequencesCompleted: matchPlayers.sequencesCompleted,
        chipColor: matchPlayers.chipColor,
      })
      .from(matchPlayers)
      .innerJoin(users, eq(matchPlayers.userId, users.id))
      .where(inArray(matchPlayers.matchId, finishedIds));

    const history = matchRows.map((m) => ({
      id: m.id,
      mode: m.mode,
      status: m.status,
      finishReason: m.finishReason,
      startedAt: m.startedAt,
      endedAt: m.endedAt,
      players: allPlayers.filter((p) => p.matchId === m.id),
    }));

    return { matches: history };
  });
}
