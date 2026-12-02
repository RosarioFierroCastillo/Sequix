# Diseño de Base de Datos (PostgreSQL 16)

**Owner:** DBA (`role-dba`)  
**ORM:** Drizzle ORM (`packages/db`)  
**Última actualización:** 2026-12-01

---

## 1. Diagrama Entidad-Relación (MVP + Base Escalable)

```mermaid
erDiagram
    users ||--o{ friendships : "sends/receives"
    users ||--o{ match_players : "participates"
    matches ||--|{ match_players : "has"
    matches ||--o{ match_moves : "logs"
    users ||--|| user_stats : "aggregates"

    users {
        uuid id PK
        varchar username UK
        varchar email UK
        text password_hash
        varchar avatar_color
        timestamptz created_at
        timestamptz updated_at
    }

    friendships {
        uuid id PK
        uuid requester_id FK
        uuid addressee_id FK
        varchar status "pending|accepted|blocked"
        timestamptz created_at
        timestamptz updated_at
    }

    matches {
        uuid id PK
        varchar mode "1v1|3p|2v2"
        varchar status "active|finished|abandoned"
        uuid winner_user_id FK
        varchar finish_reason "sequences|forfeit|disconnect|draw"
        timestamptz started_at
        timestamptz ended_at
    }

    match_players {
        uuid id PK
        uuid match_id FK
        uuid user_id FK
        int seat_index
        int team_index
        varchar chip_color
        int sequences_completed
        boolean is_winner
    }

    match_moves {
        uuid id PK
        uuid match_id FK
        int move_number
        uuid player_id FK
        varchar action_type "play|wild|remove|dead_discard"
        varchar card_code
        int target_row
        int target_col
        timestamptz created_at
    }

    user_stats {
        uuid user_id PK_FK
        int games_played
        int games_won
        int games_lost
        int games_drawn
        int current_streak
        int best_streak
        int elo_rating "Default 1200 (Fase 3)"
        timestamptz updated_at
    }
```

---

## 2. Decisiones Clave del DBA
1. **Amistades sin duplicados bidireccionales:** Constraint `CHECK (requester_id <> addressee_id)` e índice único funcional sobre `(LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id))` para impedir que A envíe solicitud a B si B ya envió a A.
2. **Transacciones ACID al finalizar partida:** Al terminar una partida, en una sola transacción PostgreSQL se actualiza `matches`, `match_players` y `user_stats` (ganadas, perdidas, racha).
3. **Historial optimizado:** Índice en `match_players(user_id, match_id)` y `matches(ended_at DESC)` para cargar el historial W/L de un jugador en < 5ms.
4. **Escalabilidad a Fase 3:** `elo_rating` y `match_moves` se incluyen desde el esquema base (o en migración limpia) para no romper compatibilidad al abrir al público.
