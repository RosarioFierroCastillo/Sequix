import { eq, or } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { userStats, users, type Database } from "@sequence/db";
import { env } from "../config.js";
import { signSessionToken } from "../auth/jwt.js";
import { requireAuth } from "../auth/middleware.js";
import { hashPassword, verifyPassword } from "../auth/password.js";

const RegisterSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username may only contain letters, numbers, and underscores"),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
});

const LoginSchema = z.object({
  identifier: z.string().min(1), // email or username
  password: z.string().min(1),
});

export function registerAuthRoutes(app: FastifyInstance, db: Database) {
  app.post("/auth/register", async (request, reply) => {
    const parsed = RegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
    }
    const { username, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.username, username), eq(users.email, normalizedEmail)))
      .limit(1);

    if (existing.length > 0) {
      return reply.code(409).send({
        error: "CONFLICT",
        message: "Username or email is already registered.",
      });
    }

    const passwordHash = await hashPassword(password);

    const createdUser = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(users)
        .values({
          username,
          email: normalizedEmail,
          passwordHash,
        })
        .returning({
          id: users.id,
          username: users.username,
          email: users.email,
          avatarColor: users.avatarColor,
          createdAt: users.createdAt,
        });

      if (!inserted) throw new Error("Failed to insert user");

      await tx.insert(userStats).values({
        userId: inserted.id,
      });

      return inserted;
    });

    const token = await signSessionToken({
      userId: createdUser.id,
      username: createdUser.username,
    });

    reply.setCookie(env.COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return reply.code(201).send({ user: createdUser });
  });

  app.post("/auth/login", async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
    }
    const { identifier, password } = parsed.data;
    const lowerId = identifier.toLowerCase();

    const [user] = await db
      .select()
      .from(users)
      .where(or(eq(users.username, identifier), eq(users.email, lowerId)))
      .limit(1);

    if (!user) {
      return reply.code(401).send({ error: "INVALID_CREDENTIALS", message: "Invalid credentials." });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      return reply.code(401).send({ error: "INVALID_CREDENTIALS", message: "Invalid credentials." });
    }

    const token = await signSessionToken({ userId: user.id, username: user.username });
    reply.setCookie(env.COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarColor: user.avatarColor,
        createdAt: user.createdAt,
      },
    };
  });

  app.post("/auth/logout", async (_request, reply) => {
    reply.clearCookie(env.COOKIE_NAME, { path: "/" });
    return { ok: true };
  });

  app.get("/auth/me", { preHandler: [requireAuth] }, async (request, reply) => {
    const userId = request.sessionUser!.userId;
    const [row] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        avatarColor: users.avatarColor,
        createdAt: users.createdAt,
        gamesPlayed: userStats.gamesPlayed,
        gamesWon: userStats.gamesWon,
        gamesLost: userStats.gamesLost,
        gamesDrawn: userStats.gamesDrawn,
        currentStreak: userStats.currentStreak,
        bestStreak: userStats.bestStreak,
      })
      .from(users)
      .leftJoin(userStats, eq(users.id, userStats.userId))
      .where(eq(users.id, userId))
      .limit(1);

    if (!row) {
      return reply.code(404).send({ error: "NOT_FOUND" });
    }
    return { user: row };
  });
}
