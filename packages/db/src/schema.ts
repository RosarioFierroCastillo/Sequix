import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: varchar("username", { length: 32 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  avatarColor: varchar("avatar_color", { length: 16 }).notNull().default("#2563eb"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const friendships = pgTable(
  "friendships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addresseeId: uuid("addressee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 16 }).notNull().default("pending"), // pending | accepted | blocked
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("no_self_friendship", sql`${table.requesterId} <> ${table.addresseeId}`),
    uniqueIndex("unique_friendship_pair").on(
      sql`LEAST(${table.requesterId}, ${table.addresseeId})`,
      sql`GREATEST(${table.requesterId}, ${table.addresseeId})`
    ),
    index("idx_friendships_addressee_status").on(table.addresseeId, table.status),
  ]
);

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mode: varchar("mode", { length: 8 }).notNull().default("1v1"), // 1v1 | 3p | 2v2
    status: varchar("status", { length: 16 }).notNull().default("active"), // active | finished | abandoned
    winnerUserId: uuid("winner_user_id").references(() => users.id, { onDelete: "set null" }),
    finishReason: varchar("finish_reason", { length: 24 }), // sequences | forfeit | disconnect | draw
    stateJson: jsonb("state_json"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (table) => [index("idx_matches_ended_at").on(table.endedAt)]
);

export const matchPlayers = pgTable(
  "match_players",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seatIndex: integer("seat_index").notNull(),
    teamIndex: integer("team_index").notNull(),
    chipColor: varchar("chip_color", { length: 16 }).notNull(),
    sequencesCompleted: integer("sequences_completed").notNull().default(0),
    isWinner: boolean("is_winner").notNull().default(false),
  },
  (table) => [
    uniqueIndex("unique_match_player").on(table.matchId, table.userId),
    index("idx_match_players_user").on(table.userId, table.matchId),
  ]
);

export const matchMoves = pgTable(
  "match_moves",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    moveNumber: integer("move_number").notNull(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actionType: varchar("action_type", { length: 16 }).notNull(), // play | wild | remove | dead_discard
    cardCode: varchar("card_code", { length: 4 }).notNull(),
    targetRow: integer("target_row"),
    targetCol: integer("target_col"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_match_moves_match_num").on(table.matchId, table.moveNumber)]
);

export const userStats = pgTable("user_stats", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  gamesPlayed: integer("games_played").notNull().default(0),
  gamesWon: integer("games_won").notNull().default(0),
  gamesLost: integer("games_lost").notNull().default(0),
  gamesDrawn: integer("games_drawn").notNull().default(0),
  currentStreak: integer("current_streak").notNull().default(0),
  bestStreak: integer("best_streak").notNull().default(0),
  eloRating: integer("elo_rating").notNull().default(1200),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
