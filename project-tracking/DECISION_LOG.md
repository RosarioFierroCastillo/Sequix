# Registro de Decisiones de Arquitectura (ADR / Decision Log)

| ID | Fecha | Decisión | Alternativas Consideradas | Motivo |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | 2026-12-01 | **Next.js (App Router) + Fastify/Socket.IO separados en monorepo** | Solo Next.js API Routes / Server Actions | Next.js serverless no mantiene conexiones WebSocket persistentes de forma óptima. Separar `apps/server` permite latencia baja, estado en memoria/Valkey y escalado independiente. |
| **ADR-002** | 2026-12-01 | **PostgreSQL 16 + Drizzle ORM** | Prisma, MongoDB, SQLite | PostgreSQL es 100% open-source, robusto y relacional (ideal para amigos, partidas y stats ACID). Drizzle es ligero, rápido y sin binarios propietarios. |
| **ADR-003** | 2026-12-01 | **Valkey en lugar de Redis propietario** | Redis 7.4+ (licencia dual) | Valkey es el fork 100% open-source (BSD-3-Clause) respaldado por la Linux Foundation, compatible con el protocolo Redis. |
| **ADR-004** | 2026-12-01 | **Motor de juego puro en `packages/game-engine`** | Lógica mezclada en el servidor Socket.IO | Permite testear el 100% de las reglas de Sequence en milisegundos con Vitest sin levantar BD ni red. |
| **ADR-005** | 2026-12-01 | **Separación de roles `role-ui-designer` y `role-ux-designer` + Estética Tabletop** | Mantener un único rol `role-ux-ui` genérico | Separar Dirección de Arte (fieltro, madera, cartas marfil, fichas 3D) de Game UX (ergonomía 10x10, hover+selección, recuperación de errores sin expulsar sesión) evita UIs administrativas/corporativas. |
| **ADR-006** | 2026-12-01 | **`inArray` en Drizzle + `Content-Type` condicional + `ApiError` (redirect solo en 401)** | `ANY(array)` en SQL crudo y `Content-Type` fijo en `fetch` | `sql` con `ANY(otherIds)` fallaba con HTTP 500 en `postgres.js`; Fastify v5 rechaza JSON vacío con 400; `catch` genérico expulsaba al login ocultando el error real. |
