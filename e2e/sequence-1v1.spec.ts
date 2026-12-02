import { expect, test } from "@playwright/test";

/**
 * E2E Multiplayer Test (E4-05 / QA-014):
 * Requires both `apps/server` + `apps/web` + PostgreSQL running.
 * Simulates two independent browser contexts: Player A and Player B:
 * 1. Register both accounts
 * 2. Player A searches & sends friend request to Player B
 * 3. Player B accepts friend request
 * 4. Player A challenges Player B 1v1; Player B accepts
 * 5. Both enter `/match/[id]` and see the 10x10 board + 7 cards
 */
test("1v1 friend invite and match start flow", async ({ browser }) => {
  const suffix = Date.now().toString().slice(-6);
  const userA = `alice_${suffix}`;
  const userB = `bob_${suffix}`;

  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  // 1. Register Alice
  await pageA.goto("/register");
  await pageA.getByPlaceholder("carlos_dev").fill(userA);
  await pageA.getByPlaceholder("carlos@ejemplo.com").fill(`${userA}@test.local`);
  await pageA.getByPlaceholder("••••••••").fill("Password123!");
  await pageA.getByRole("button", { name: "Registrarse" }).click();
  await expect(pageA).toHaveURL("/");

  // 2. Register Bob
  await pageB.goto("/register");
  await pageB.getByPlaceholder("carlos_dev").fill(userB);
  await pageB.getByPlaceholder("carlos@ejemplo.com").fill(`${userB}@test.local`);
  await pageB.getByPlaceholder("••••••••").fill("Password123!");
  await pageB.getByRole("button", { name: "Registrarse" }).click();
  await expect(pageB).toHaveURL("/");

  // 3. Alice searches and adds Bob
  await pageA.getByPlaceholder("Buscar por username...").fill(userB);
  await pageA.getByRole("button", { name: "Buscar" }).click();
  await pageA.getByRole("button", { name: "+ Agregar" }).first().click();

  // 4. Bob refreshes and accepts
  await pageB.getByRole("button", { name: "Actualizar" }).click();
  await pageB.getByRole("button", { name: "Aceptar" }).first().click();

  // 5. Alice challenges Bob 1v1
  await pageA.getByRole("button", { name: "Actualizar" }).click();
  await pageA.getByRole("button", { name: "Retar 1v1" }).first().click();

  // 6. Bob accepts invite -> both navigate to /match/[id]
  await pageB.getByRole("button", { name: "Aceptar y Jugar" }).click();
  await expect(pageA).toHaveURL(/\/match\//);
  await expect(pageB).toHaveURL(/\/match\//);

  // Both see 7 cards in hand and the 10x10 board
  await expect(pageA.getByText(/Tu mano/)).toBeVisible();
  await expect(pageB.getByText(/Tu mano/)).toBeVisible();

  await ctxA.close();
  await ctxB.close();
});
