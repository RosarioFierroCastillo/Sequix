import { desc, eq, inArray } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { matches, matchPlayers, users, type Database } from "@sequence/db";
import { requireAuth } from "../auth/middleware.js";

export function registerMatchHistoryRoutes(app: FastifyInstance, db: Database) {
  app.get("/matches/history", { preHandler: [requireAuth] }, async (request) => {
    const me = request.sessionUser!.userId;

    const myParticipations = await db
      .select({
        matchId: matchPlayers.matchId,
        isWinner: matchPlayers.isWinner,
        sequencesCompleted: matchPlayers.sequencesCompleted,
        chipColor: matchPlayers.chipColor,
      })
      .from(matchPlayers)
      .where(eq(matchPlayers.userId, me));

    if (myParticipations.length === 0) {
      return { matches: [] };
    }

    const matchIds = myParticipations.map((p) => p.matchId);
    const matchRows = await db
      .select()
      .from(matches)
      .where(inArray(matches.id, matchIds))
      .orderBy(desc(matches.startedAt))
      .limit(30);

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
      .where(inArray(matchPlayers.matchId, matchIds));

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
