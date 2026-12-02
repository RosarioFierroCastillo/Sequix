import { eq, or, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { userStats, users, type Database } from "@sequence/db";
import { env, isCookieSecure } from "../config.js";
import { signSessionToken } from "../auth/jwt.js";
import { requireAuth } from "../auth/middleware.js";
import { hashPassword, verifyPassword } from "../auth/password.js";

const RegisterSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "El usuario debe tener al menos 3 caracteres")
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Solo letras, números y guion bajo (_)"),
  email: z.string().trim().email("Correo inválido").max(255),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(128),
});

const LoginSchema = z.object({
  identifier: z.string().trim().min(1),
  password: z.string().min(1),
});

export function registerAuthRoutes(
  app: FastifyInstance,
  db: Database,
  getActiveMatchId?: (userId: string) => string | null
) {
  app.post("/auth/register", async (request, reply) => {
    const parsed = RegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Datos de registro inválidos.";
      return reply
        .code(400)
        .send({ error: "VALIDATION_ERROR", message: firstIssue, details: parsed.error.flatten() });
    }
    const { username, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(
        or(
          sql`LOWER(${users.username}) = LOWER(${username})`,
          eq(users.email, normalizedEmail)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return reply.code(409).send({
        error: "CONFLICT",
        message: "Ese usuario o correo ya está registrado.",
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
      secure: isCookieSecure,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return reply.code(201).send({ user: createdUser });
  });

  app.post("/auth/login", async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: "VALIDATION_ERROR", message: "Completa usuario y contraseña." });
    }
    const { identifier, password } = parsed.data;
    const lowerId = identifier.toLowerCase();

    const [user] = await db
      .select()
      .from(users)
      .where(
        or(
          sql`LOWER(${users.username}) = LOWER(${identifier})`,
          eq(users.email, lowerId)
        )
      )
      .limit(1);

    if (!user) {
      return reply
        .code(401)
        .send({ error: "INVALID_CREDENTIALS", message: "Usuario o contraseña incorrectos." });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      return reply
        .code(401)
        .send({ error: "INVALID_CREDENTIALS", message: "Usuario o contraseña incorrectos." });
    }

    const token = await signSessionToken({ userId: user.id, username: user.username });
    reply.setCookie(env.COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isCookieSecure,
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
      return reply.code(404).send({ error: "NOT_FOUND", message: "Usuario no encontrado." });
    }

    return {
      user: {
        ...row,
        gamesPlayed: row.gamesPlayed ?? 0,
        gamesWon: row.gamesWon ?? 0,
        gamesLost: row.gamesLost ?? 0,
        gamesDrawn: row.gamesDrawn ?? 0,
        currentStreak: row.currentStreak ?? 0,
        bestStreak: row.bestStreak ?? 0,
        activeMatchId: getActiveMatchId?.(userId) ?? null,
      },
    };
  });
}
