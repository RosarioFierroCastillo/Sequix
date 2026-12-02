import { SignJWT, jwtVerify } from "jose";
import { env } from "../config.js";

const secretKey = new TextEncoder().encode(env.JWT_SECRET);

export interface SessionPayload {
  userId: string;
  username: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ username: payload.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    if (!payload.sub || typeof payload.username !== "string") {
      return null;
    }
    return {
      userId: payload.sub,
      username: payload.username,
    };
  } catch {
    return null;
  }
}
