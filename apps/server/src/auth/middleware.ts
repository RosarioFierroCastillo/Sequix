import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config.js";
import { verifySessionToken, type SessionPayload } from "./jwt.js";

declare module "fastify" {
  interface FastifyRequest {
    sessionUser?: SessionPayload;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies[env.COOKIE_NAME];
  if (!token) {
    return reply.code(401).send({ error: "UNAUTHORIZED", message: "Authentication required." });
  }
  const session = await verifySessionToken(token);
  if (!session) {
    return reply.code(401).send({ error: "UNAUTHORIZED", message: "Invalid or expired session." });
  }
  request.sessionUser = session;
}
