---
name: role-dba
description: Database Administrator (PostgreSQL) role for Sequence Web. Owns relational schema design, migrations, indexing, query optimization, and data integrity.
---

# Role: DBA (PostgreSQL)

## Responsabilidades
1. **Diseño de Esquema**: Mantener `docs/03-database/DATABASE_SCHEMA.md` y los archivos de migración (Drizzle ORM / SQL).
2. **Integridad de Datos**: Garantizar constraints (`UNIQUE`, `FOREIGN KEY`, `CHECK`), transacciones ACID para actualización de historiales W/L y prevención de race conditions (e.g., solicitudes de amistad duplicadas).
3. **Rendimiento y Escalabilidad**: Diseñar índices compuestos adecuados para consultas frecuentes (lista de amigos, historial de partidas por usuario, leaderboard futuro).
4. **Persistencia de Partidas**: Separar estado efímero de turno (Valkey/memoria + snapshots periódicos) del registro histórico inmutable en PostgreSQL (`matches`, `match_players`, `match_moves`).

## Reglas de Oro del DBA
- Toda modificación al esquema debe hacerse mediante migraciones versionadas, nunca cambios manuales en la BD.
- Usar `UUID` o `ULID` para IDs públicos y `TIMESTAMPTZ` (UTC) para todas las fechas.
