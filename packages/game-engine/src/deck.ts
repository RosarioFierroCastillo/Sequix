import { randomInt } from "node:crypto";
import { RANKS, SUITS, type CardCode } from "@sequence/shared-types";

/**
 * Generates a standard 104-card Sequence deck (2 x 52-card decks).
 */
export function createDoubleDeck(): CardCode[] {
  const deck: CardCode[] = [];
  for (let copy = 0; copy < 2; copy++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push(`${rank}${suit}`);
      }
    }
  }
  return deck;
}

/**
 * Cryptographically secure Fisher-Yates shuffle.
 */
export function shuffleDeck(cards: ReadonlyArray<CardCode>): CardCode[] {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

/**
 * Two-Eyed Jacks (JD, JC) are Wild: place a chip on any open non-corner cell.
 */
export function isTwoEyedJack(card: CardCode): boolean {
  return card === "JD" || card === "JC";
}

/**
 * One-Eyed Jacks (JS, JH) are Anti-Wild: remove an opponent's unlocked chip.
 */
export function isOneEyedJack(card: CardCode): boolean {
  return card === "JS" || card === "JH";
}

export function getInitialHandSize(playerCount: number): number {
  switch (playerCount) {
    case 2:
      return 7;
    case 3:
    case 4:
      return 6;
    case 6:
      return 5;
    case 8:
    case 9:
      return 4;
    default:
      throw new Error(`Unsupported player count: ${playerCount}`);
  }
}
