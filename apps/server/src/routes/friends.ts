import { and, eq, ilike, inArray, ne, or } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { friendships, users, type Database } from "@sequence/db";
import { requireAuth } from "../auth/middleware.js";

const SendRequestSchema = z.object({
  addresseeId: z.string().uuid(),
});

const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export function registerFriendRoutes(
  app: FastifyInstance,
  db: Database,
  isUserOnline: (userId: string) => boolean,
  isUserInGame: (userId: string) => boolean,
  notifyUser?: (userId: string, event: string, payload: unknown) => void
) {
  // Search users by username
  app.get("/users/search", { preHandler: [requireAuth] }, async (request, reply) => {
    const q = (request.query as { q?: string }).q?.trim() ?? "";
    if (q.length < 2) {
      return reply.code(400).send({ error: "QUERY_TOO_SHORT", message: "Mínimo 2 caracteres." });
    }
    const me = request.sessionUser!.userId;
    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        avatarColor: users.avatarColor,
      })
      .from(users)
      .where(and(ilike(users.username, `%${q}%`), ne(users.id, me)))
      .limit(15);

    return { users: rows };
  });

  // List accepted friends + pending requests
  app.get("/friends", { preHandler: [requireAuth] }, async (request) => {
    const me = request.sessionUser!.userId;

    const rows = await db
      .select({
        friendshipId: friendships.id,
        requesterId: friendships.requesterId,
        addresseeId: friendships.addresseeId,
        status: friendships.status,
        createdAt: friendships.createdAt,
      })
      .from(friendships)
      .where(or(eq(friendships.requesterId, me), eq(friendships.addresseeId, me)));

    const otherIds = rows.map((r) => (r.requesterId === me ? r.addresseeId : r.requesterId));
    const userMap = new Map<string, { id: string; username: string; avatarColor: string }>();

    if (otherIds.length > 0) {
      const otherUsers = await db
        .select({
          id: users.id,
          username: users.username,
          avatarColor: users.avatarColor,
        })
        .from(users)
        .where(inArray(users.id, otherIds));

      for (const u of otherUsers) {
        userMap.set(u.id, u);
      }
    }

    const friends: Array<{
      friendshipId: string;
      user: { id: string; username: string; avatarColor: string };
      presence: "online" | "in-game" | "offline";
    }> = [];
    const incomingRequests: Array<{
      friendshipId: string;
      from: { id: string; username: string; avatarColor: string };
      createdAt: Date;
    }> = [];
    const outgoingRequests: Array<{
      friendshipId: string;
      to: { id: string; username: string; avatarColor: string };
      createdAt: Date;
    }> = [];

    for (const r of rows) {
      const otherId = r.requesterId === me ? r.addresseeId : r.requesterId;
      const otherUser = userMap.get(otherId);
      if (!otherUser) continue;

      if (r.status === "accepted") {
        const presence = isUserInGame(otherId)
          ? "in-game"
          : isUserOnline(otherId)
            ? "online"
            : "offline";
        friends.push({ friendshipId: r.friendshipId, user: otherUser, presence });
      } else if (r.status === "pending") {
        if (r.addresseeId === me) {
          incomingRequests.push({
            friendshipId: r.friendshipId,
            from: otherUser,
            createdAt: r.createdAt,
          });
        } else {
          outgoingRequests.push({
            friendshipId: r.friendshipId,
            to: otherUser,
            createdAt: r.createdAt,
          });
        }
      }
    }

    return { friends, incomingRequests, outgoingRequests };
  });

  // Send friend request
  app.post("/friends/request", { preHandler: [requireAuth] }, async (request, reply) => {
    const parsed = SendRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR", message: "Usuario inválido." });
    }
    const me = request.sessionUser!.userId;
    const { addresseeId } = parsed.data;

    if (me === addresseeId) {
      return reply
        .code(400)
        .send({ error: "SELF_REQUEST", message: "No puedes agregarte a ti mismo." });
    }

    const [target] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, addresseeId))
      .limit(1);

    if (!target) {
      return reply.code(404).send({ error: "USER_NOT_FOUND", message: "Usuario no encontrado." });
    }

    const existing = await db
      .select({ id: friendships.id, status: friendships.status })
      .from(friendships)
      .where(
        or(
          and(eq(friendships.requesterId, me), eq(friendships.addresseeId, addresseeId)),
          and(eq(friendships.requesterId, addresseeId), eq(friendships.addresseeId, me))
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return reply.code(409).send({
        error: "FRIENDSHIP_EXISTS",
        message: "Ya existe una amistad o solicitud pendiente con este usuario.",
      });
    }

    const [created] = await db
      .insert(friendships)
      .values({
        requesterId: me,
        addresseeId,
        status: "pending",
      })
      .returning();

    notifyUser?.(addresseeId, "friends:updated", { type: "request_received" });

    return reply.code(201).send({ friendship: created });
  });

  // Accept incoming friend request
  app.post("/friends/:id/accept", { preHandler: [requireAuth] }, async (request, reply) => {
    const paramParsed = UuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR", message: "ID inválido." });
    }
    const me = request.sessionUser!.userId;
    const { id } = paramParsed.data;

    const [updated] = await db
      .update(friendships)
      .set({ status: "accepted", updatedAt: new Date() })
      .where(
        and(
          eq(friendships.id, id),
          eq(friendships.addresseeId, me),
          eq(friendships.status, "pending")
        )
      )
      .returning();

    if (!updated) {
      return reply.code(404).send({ error: "REQUEST_NOT_FOUND", message: "Solicitud no encontrada." });
    }

    notifyUser?.(updated.requesterId, "friends:updated", { type: "request_accepted" });

    return { friendship: updated };
  });

  // Reject, cancel, or remove friendship
  app.delete("/friends/:id", { preHandler: [requireAuth] }, async (request, reply) => {
    const paramParsed = UuidParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR", message: "ID inválido." });
    }
    const me = request.sessionUser!.userId;
    const { id } = paramParsed.data;

    const [deleted] = await db
      .delete(friendships)
      .where(
        and(
          eq(friendships.id, id),
          or(eq(friendships.requesterId, me), eq(friendships.addresseeId, me))
        )
      )
      .returning();

    if (!deleted) {
      return reply.code(404).send({ error: "NOT_FOUND", message: "Amistad no encontrada." });
    }

    const otherId = deleted.requesterId === me ? deleted.addresseeId : deleted.requesterId;
    notifyUser?.(otherId, "friends:updated", { type: "friendship_removed" });

    return { ok: true };
  });
}
