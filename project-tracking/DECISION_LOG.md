# Registro de Decisiones de Arquitectura (ADR / Decision Log)

| ID | Fecha | Decisión | Alternativas Consideradas | Motivo |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | 2026-12-01 | **Next.js (App Router) + Fastify/Socket.IO separados en monorepo** | Solo Next.js API Routes / Server Actions | Next.js serverless no mantiene conexiones WebSocket persistentes de forma óptima. Separar `apps/server` permite latencia baja, estado en memoria/Valkey y escalado independiente. |
| **ADR-002** | 2026-12-01 | **PostgreSQL 16 + Drizzle ORM** | Prisma, MongoDB, SQLite | PostgreSQL es 100% open-source, robusto y relacional (ideal para amigos, partidas y stats ACID). Drizzle es ligero, rápido y sin binarios propietarios. |
| **ADR-003** | 2026-12-01 | **Valkey en lugar de Redis propietario** | Redis 7.4+ (licencia dual) | Valkey es el fork 100% open-source (BSD-3-Clause) respaldado por la Linux Foundation, compatible con el protocolo Redis. |
| **ADR-004** | 2026-12-01 | **Motor de juego puro en `packages/game-engine`** | Lógica mezclada en el servidor Socket.IO | Permite testear el 100% de las reglas de Sequence en milisegundos con Vitest sin levantar BD ni red. |
