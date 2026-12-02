import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "./jwt.js";
import { hashPassword, verifyPassword } from "./password.js";

describe("Server Auth Utilities", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const hashed = await hashPassword("SuperSecret123!");
    expect(hashed).not.toBe("SuperSecret123!");
    expect(await verifyPassword(hashed, "SuperSecret123!")).toBe(true);
    expect(await verifyPassword(hashed, "WrongPassword")).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await signSessionToken({ userId: "user-123", username: "carlos" });
    const payload = await verifySessionToken(token);
    expect(payload).toEqual({ userId: "user-123", username: "carlos" });
    expect(await verifySessionToken("invalid.token.value")).toBeNull();
  });
});
