import Fastify from "fastify";
import fastifyCookie from "@fastify/cookie";
import fastifyCors from "@fastify/cors";
import { createDb } from "@sequence/db";
import { env } from "./config.js";
import { createRealtimeServer } from "./realtime/socketServer.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerFriendRoutes } from "./routes/friends.js";
import { registerMatchHistoryRoutes } from "./routes/matches.js";

async function bootstrap() {
  const app = Fastify({ logger: true });

  await app.register(fastifyCors, {
    origin: env.WEB_ORIGIN,
    credentials: true,
  });

  await app.register(fastifyCookie);

  const db = createDb(env.DATABASE_URL);
  const { isUserOnline, isUserInGame, getActiveMatchId, notifyUser } = createRealtimeServer(
    app.server,
    db
  );

  app.get("/health", async () => ({ ok: true, service: "sequence-server" }));

  registerAuthRoutes(app, db, getActiveMatchId);
  registerFriendRoutes(app, db, isUserOnline, isUserInGame, notifyUser);
  registerMatchHistoryRoutes(app, db);

  await app.listen({ port: env.SERVER_PORT, host: "0.0.0.0" });
}

bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
