import Fastify from "fastify";
import fastifyCookie from "@fastify/cookie";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@sequence/db";
import { signSessionToken } from "../auth/jwt.js";
import { env } from "../config.js";
import { registerAuthRoutes } from "./auth.js";
import { registerFriendRoutes } from "./friends.js";

const ALICE_ID = "11111111-1111-4111-8111-111111111111";
const BOB_ID = "22222222-2222-4222-8222-222222222222";
const CAROL_ID = "33333333-3333-4333-8333-333333333333";
const FRIENDSHIP_1 = "44444444-4444-4444-8444-444444444444";
const FRIENDSHIP_2 = "55555555-5555-4555-8555-555555555555";

function createMockDb(selectResults: unknown[][], mutationResults: unknown[][] = []) {
  let selectIdx = 0;
  let mutIdx = 0;

  const makeSelectChain = () => {
    const result = selectResults[selectIdx++] ?? [];
    const chain = {
      from: () => chain,
      where: () => chain,
      leftJoin: () => chain,
      limit: () => Promise.resolve(result),
      then: (resolve: (val: unknown) => void) => Promise.resolve(result).then(resolve),
    };
    return chain;
  };

  const makeMutationChain = () => {
    const result = mutationResults[mutIdx++] ?? [];
    const chain = {
      values: () => chain,
      set: () => chain,
      where: () => chain,
      returning: () => Promise.resolve(result),
    };
    return chain;
  };

  return {
    select: () => makeSelectChain(),
    insert: () => makeMutationChain(),
    update: () => makeMutationChain(),
    delete: () => makeMutationChain(),
  } as unknown as Database;
}

describe("Friends & Auth Route Regressions", () => {
  const serversToClose: Array<() => Promise<void>> = [];

  afterAll(async () => {
    for (const close of serversToClose) {
      await close();
    }
  });

  async function startTestServer(db: Database, notifyUser?: (u: string, e: string, p: unknown) => void) {
    const app = Fastify();
    await app.register(fastifyCookie);
    registerAuthRoutes(app, db);
    registerFriendRoutes(
      app,
      db,
      (id) => id === CAROL_ID,
      () => false,
      notifyUser
    );
    const address = await app.listen({ port: 0, host: "127.0.0.1" });
    serversToClose.push(() => app.close());
    return address;
  }

  beforeAll(() => {
    // Ensure clean state
  });

  it("GET /friends returns friends, incoming and outgoing requests cleanly", async () => {
    const db = createMockDb([
      [
        {
          friendshipId: FRIENDSHIP_1,
          requesterId: ALICE_ID,
          addresseeId: BOB_ID,
          status: "pending",
          createdAt: new Date("2026-12-01T00:00:00Z"),
        },
        {
          friendshipId: FRIENDSHIP_2,
          requesterId: CAROL_ID,
          addresseeId: ALICE_ID,
          status: "accepted",
          createdAt: new Date("2026-12-01T00:00:00Z"),
        },
      ],
      [
        { id: BOB_ID, username: "bob", avatarColor: "#16a34a" },
        { id: CAROL_ID, username: "carol", avatarColor: "#2563eb" },
      ],
    ]);

    const baseUrl = await startTestServer(db);
    const token = await signSessionToken({ userId: ALICE_ID, username: "alice" });
    const res = await fetch(`${baseUrl}/friends`, {
      headers: { cookie: `${env.COOKIE_NAME}=${token}` },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      friends: Array<{ user: { username: string }; presence: string }>;
      outgoingRequests: Array<{ to: { username: string } }>;
      incomingRequests: unknown[];
    };
    expect(body.friends).toHaveLength(1);
    expect(body.friends[0]!.user.username).toBe("carol");
    expect(body.friends[0]!.presence).toBe("online");
    expect(body.outgoingRequests).toHaveLength(1);
    expect(body.outgoingRequests[0]!.to.username).toBe("bob");
    expect(body.incomingRequests).toHaveLength(0);
  });

  it("POST /friends/:id/accept and DELETE /friends/:id work without body and reject invalid UUIDs", async () => {
    const db = createMockDb(
      [],
      [
        [{ id: FRIENDSHIP_1, requesterId: BOB_ID, addresseeId: ALICE_ID, status: "accepted" }],
        [{ id: FRIENDSHIP_1, requesterId: BOB_ID, addresseeId: ALICE_ID, status: "accepted" }],
      ]
    );
    const notifyUser = vi.fn();
    const baseUrl = await startTestServer(db, notifyUser);
    const token = await signSessionToken({ userId: ALICE_ID, username: "alice" });

    // Invalid UUID returns 400
    const badRes = await fetch(`${baseUrl}/friends/not-a-uuid/accept`, {
      method: "POST",
      headers: { cookie: `${env.COOKIE_NAME}=${token}` },
    });
    expect(badRes.status).toBe(400);

    // Valid accept with empty body (no Content-Type) succeeds and notifies requester
    const acceptRes = await fetch(`${baseUrl}/friends/${FRIENDSHIP_1}/accept`, {
      method: "POST",
      headers: { cookie: `${env.COOKIE_NAME}=${token}` },
    });
    expect(acceptRes.status).toBe(200);
    expect(notifyUser).toHaveBeenCalledWith(BOB_ID, "friends:updated", {
      type: "request_accepted",
    });

    // Valid delete with empty body (no Content-Type) succeeds and notifies other user
    const deleteRes = await fetch(`${baseUrl}/friends/${FRIENDSHIP_1}`, {
      method: "DELETE",
      headers: { cookie: `${env.COOKIE_NAME}=${token}` },
    });
    expect(deleteRes.status).toBe(200);
    expect(notifyUser).toHaveBeenCalledWith(BOB_ID, "friends:updated", {
      type: "friendship_removed",
    });
  });

  it("POST /auth/logout succeeds without request body", async () => {
    const db = createMockDb([]);
    const baseUrl = await startTestServer(db);
    const res = await fetch(`${baseUrl}/auth/logout`, { method: "POST" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
