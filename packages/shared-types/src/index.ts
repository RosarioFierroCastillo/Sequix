import { z } from "zod";

export const SUITS = ["S", "H", "D", "C"] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
export type Rank = (typeof RANKS)[number];

/** Card code format: e.g. "AS", "10H", "JD", "KC" */
export type CardCode = `${Rank}${Suit}`;

export type ChipColor = "blue" | "green" | "red";

export interface BoardCell {
  row: number;
  col: number;
  /** "FREE" for the 4 corners, otherwise a non-Jack CardCode */
  card: CardCode | "FREE";
  /** Which team/player owns the chip currently on this cell, or null */
  chipTeam: number | null;
  /** True if this chip is part of a completed sequence (protected from 1-eyed Jack) */
  locked: boolean;
}

export interface SequenceLine {
  teamIndex: number;
  cells: Array<{ row: number; col: number }>;
}

export interface PublicPlayerState {
  userId: string;
  username: string;
  seatIndex: number;
  teamIndex: number;
  chipColor: ChipColor;
  handCount: number;
  connected: boolean;
}

/**
 * Sanitized game state sent to a specific player.
 * Never exposes the hidden deck order or opponents' cards.
 */
export interface SanitizedGameState {
  matchId: string;
  mode: "1v1" | "3p" | "2v2";
  status: "active" | "finished" | "abandoned";
  board: BoardCell[][];
  players: PublicPlayerState[];
  myHand: CardCode[];
  myUserId: string;
  currentTurnUserId: string;
  sequencesRequired: number;
  completedSequences: SequenceLine[];
  discardPileTop: CardCode | null;
  deckRemainingCount: number;
  deadCardDiscardedThisTurn: boolean;
  winnerTeamIndex: number | null;
  finishReason: "sequences" | "forfeit" | "disconnect" | "draw" | null;
  lastMove: {
    userId: string;
    action: "play" | "wild" | "remove" | "dead_discard";
    card: CardCode;
    row?: number;
    col?: number;
  } | null;
}

export const PlayCardPayloadSchema = z.object({
  matchId: z.string().uuid(),
  card: z.string().min(2).max(3),
  row: z.number().int().min(0).max(9),
  col: z.number().int().min(0).max(9),
});

export const DiscardDeadCardPayloadSchema = z.object({
  matchId: z.string().uuid(),
  card: z.string().min(2).max(3),
});

export type PlayCardPayload = z.infer<typeof PlayCardPayloadSchema>;
export type DiscardDeadCardPayload = z.infer<typeof DiscardDeadCardPayloadSchema>;
