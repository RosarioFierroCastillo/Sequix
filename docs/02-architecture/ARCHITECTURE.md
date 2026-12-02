# Arquitectura del Sistema — Sequence Web (100% Open Source)

**Owner:** Software Architect (`role-architect`)  
**Última actualización:** 2026-12-01

---

## 1. Stack Tecnológico Recomendado (100% Open Source)

| Capa | Tecnología | Licencia | Justificación |
| :--- | :--- | :--- | :--- |
| **Monorepo** | `pnpm` workspaces + `Turborepo` | MIT / MPL-2.0 | Separa `web`, `server`, `game-engine` y `shared-types` sin fricción. |
| **Frontend** | **Next.js (App Router)** + React + TypeScript + Tailwind CSS | MIT | Excelente DX, SSR para SEO/landing pública en Fase 3, y React rápido para el tablero. |
| **Real-Time Server** | **Node.js** + **Fastify** + **Socket.IO** | MIT | Next.js serverless no es óptimo para WebSockets con estado. Fastify + Socket.IO da baja latencia, salas y reconexión nativa. |
| **Motor de Juego** | **TypeScript puro** (`packages/game-engine`) | MIT | Cero dependencias de red/BD. Determinista, inmutable y testeable al 100%. |
| **Base de Datos** | **PostgreSQL 16** | PostgreSQL License | Robusto, ACID, JSONB para snapshots/movimientos si hace falta, estándar de la industria. |
| **ORM / Migraciones** | **Drizzle ORM** + `drizzle-kit` | Apache-2.0 | Ligero, SQL-first, tipado estricto en TS y sin binarios pesados. |
| **Cache / PubSub** | **Valkey** (fork open-source de Redis) | BSD-3-Clause | Presencia online, estado efímero de salas y escalado horizontal de Socket.IO. |
| **Autenticación** | **Argon2id** (`@node-rs/argon2`) + JWT / HTTP-only Cookies (o **Better Auth**) | MIT | Control total sin depender de Auth0/Clerk propietarios. |
| **Validación** | **Zod** | MIT | Esquemas compartidos entre Frontend, API REST y eventos WebSocket. |
| **Testing** | **Vitest** + **Playwright** | MIT / Apache-2.0 | Vitest para motor/API; Playwright para pruebas E2E multijugador en navegador real. |
| **Infraestructura** | **Docker** & **Docker Compose** | Apache-2.0 | Entorno local idéntico a producción con un solo comando. |

---

## 2. Estructura del Monorepo (Planeada para Fase 0)

```text
c:\sequence\
├── apps/
│   ├── web/                  # Next.js App Router (UI, Auth, Amigos, Tablero, Historial)
│   └── server/               # Fastify + Socket.IO (REST API + Motor autoritativo en tiempo real)
├── packages/
│   ├── game-engine/          # Reglas oficiales de Sequence en TS puro + Vitest
│   ├── shared-types/         # Contratos TypeScript, eventos Socket.IO y schemas Zod
│   └── db/                   # Esquema Drizzle, cliente PostgreSQL y migraciones
├── docs/                     # Documentación de producto, arquitectura, BD, UX/UI y QA
├── project-tracking/         # Estado, roadmap, backlog, decisiones y bitácora de sesiones
└── docker-compose.yml        # PostgreSQL 16 + Valkey + servicios locales
```

---

## 3. Flujo de Datos y Seguridad (Servidor Autoritativo)

```mermaid
flowchart LR
    ClientA["Jugador A (Next.js)"] <-->|"Socket.IO + Zod"| Server["Fastify + Socket.IO Server"]
    ClientB["Jugador B (Next.js)"] <-->|"Socket.IO + Zod"| Server
    Server -->|"Valida y ejecuta"| Engine["packages/game-engine"]
    Server <-->|"Estado de sala / Presencia"| Valkey["Valkey (Redis OSS)"]
    Server -->|"Persistencia W/L, Amigos, Auth"| PG["PostgreSQL 16"]
```

### Principio Anti-Cheat
1. El cliente envía **solo la intención**: `{ type: "PLAY_CARD", cardId, targetRow, targetCol }` o `{ type: "DISCARD_DEAD_CARD", cardId }`.
2. El servidor verifica: ¿es el turno de este `userId`?, ¿tiene esa carta en su mano real?, ¿la casilla es válida según `game-engine`?
3. El servidor aplica la transición de estado y emite a cada jugador una **vista sanitizada** (`SanitizedGameState`) donde `opponent.hand` solo contiene `{ count: 7 }` (nunca las cartas reales) y `deck` solo `{ remainingCount: 82 }`.
