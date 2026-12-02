import { describe, expect, it } from "vitest";
import type { CardCode } from "@sequence/shared-types";
import {
  createDoubleDeck,
  createMatchState,
  discardDeadCard,
  findCardPositions,
  GameRuleError,
  OFFICIAL_BOARD_LAYOUT,
  playCard,
  sanitizeStateForPlayer,
} from "./index.js";

function makeTestMatch(customDeck?: CardCode[]) {
  return createMatchState({
    matchId: "11111111-1111-1111-1111-111111111111",
    mode: "1v1",
    players: [
      { userId: "u1", username: "Alice", seatIndex: 0, teamIndex: 0, chipColor: "blue" },
      { userId: "u2", username: "Bob", seatIndex: 1, teamIndex: 1, chipColor: "green" },
    ],
    customDeck,
    startingTurnIndex: 0,
  });
}

describe("Sequence Game Engine (QA-001 to QA-014)", () => {
  it("QA-001: official 10x10 board has 4 FREE corners and each of 48 non-Jack cards exactly twice", () => {
    expect(OFFICIAL_BOARD_LAYOUT).toHaveLength(10);
    const counts = new Map<string, number>();

    for (let r = 0; r < 10; r++) {
      expect(OFFICIAL_BOARD_LAYOUT[r]).toHaveLength(10);
      for (let c = 0; c < 10; c++) {
        const val = OFFICIAL_BOARD_LAYOUT[r]![c]!;
        const isCorner = (r === 0 || r === 9) && (c === 0 || c === 9);
        if (isCorner) {
          expect(val).toBe("FREE");
        } else {
          expect(val).not.toBe("FREE");
          expect(val.startsWith("J")).toBe(false);
          counts.set(val, (counts.get(val) ?? 0) + 1);
        }
      }
    }

    expect(counts.size).toBe(48);
    for (const [card, count] of counts.entries()) {
      expect(count, `Card ${card} should appear twice`).toBe(2);
    }
    expect(createDoubleDeck()).toHaveLength(104);
  });

  it("QA-002 & QA-003 & QA-004: plays valid card, rejects card not in hand, rejects occupied cell", () => {
    const state = makeTestMatch();
    const aliceCard = state.players[0]!.hand.find((c) => !c.startsWith("J"))!;
    const pos = findCardPositions(state.board, aliceCard)[0]!;

    // QA-003: Card not in hand
    const missingCard = (["2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S"] as CardCode[]).find(
      (c) => !state.players[0]!.hand.includes(c)
    )!;
    expect(() => playCard(state, "u1", missingCard, 0, 1)).toThrowError(GameRuleError);

    // QA-002: Valid play
    const next = playCard(state, "u1", aliceCard, pos.row, pos.col);
    expect(next.board[pos.row]![pos.col]!.chipTeam).toBe(0);
    expect(next.players[0]!.hand).toHaveLength(7);
    expect(next.currentTurnIndex).toBe(1);

    // QA-004: Occupied cell (with 2-eyed jack or matching card)
    next.players[1]!.hand[0] = "JD";
    expect(() => playCard(next, "u2", "JD", pos.row, pos.col)).toThrowError("already occupied");
  });

  it("QA-005: Two-eyed Jack places chip on any open non-corner cell", () => {
    let state = makeTestMatch();
    state.players[0]!.hand[0] = "JD";

    // Rejects corner
    expect(() => playCard(state, "u1", "JD", 0, 0)).toThrowError("corner");

    // Places on open cell (4,4)
    state = playCard(state, "u1", "JD", 4, 4);
    expect(state.board[4]![4]!.chipTeam).toBe(0);
  });

  it("QA-006 & QA-007 & QA-008: One-eyed Jack removes opponent chip, blocks own chip, blocks locked sequence chip", () => {
    let state = makeTestMatch();
    // Place Bob's chip at (2,2)
    state.board[2]![2]!.chipTeam = 1;
    // Place Alice's chip at (3,3)
    state.board[3]![3]!.chipTeam = 0;
    // Place Bob's locked chip at (4,4)
    state.board[4]![4]!.chipTeam = 1;
    state.board[4]![4]!.locked = true;

    state.players[0]!.hand[0] = "JS";

    // QA-008: Cannot target own chip
    expect(() => playCard(state, "u1", "JS", 3, 3)).toThrowError("opponent");

    // QA-007: Cannot target locked sequence chip
    expect(() => playCard(state, "u1", "JS", 4, 4)).toThrowError("completed sequence");

    // QA-006: Removes unlocked opponent chip
    state = playCard(state, "u1", "JS", 2, 2);
    expect(state.board[2]![2]!.chipTeam).toBeNull();
  });

  it("QA-009 & QA-010 & QA-011: Corner FREE sequence, extending 5->6 is still 1 sequence, crossing 2nd sequence wins 1v1", () => {
    let state = makeTestMatch();
    // Pre-fill (0,1), (0,2), (0,3) for Alice (team 0). Corner (0,0) is FREE!
    state.board[0]![1]!.chipTeam = 0;
    state.board[0]![2]!.chipTeam = 0;
    state.board[0]![3]!.chipTeam = 0;

    // Alice plays 5S at (0,4) -> completes 5-in-a-row using FREE corner (0,0)..(0,4)
    state.players[0]!.hand[0] = "5S";
    state = playCard(state, "u1", "5S", 0, 4);
    expect(state.completedSequences).toHaveLength(1);
    expect(state.status).toBe("active"); // 1v1 needs 2 sequences
    expect(state.board[0]![4]!.locked).toBe(true);

    // Bob makes a dummy move
    state.players[1]!.hand[0] = "JD";
    state = playCard(state, "u2", "JD", 8, 8);

    // QA-010: Alice extends (0,5) with 6S -> still only 1 sequence!
    state.players[0]!.hand[0] = "6S";
    state = playCard(state, "u1", "6S", 0, 5);
    expect(state.completedSequences).toHaveLength(1);
    expect(state.status).toBe("active");

    // Bob makes a dummy move
    state.players[1]!.hand[0] = "JC";
    state = playCard(state, "u2", "JC", 8, 7);

    // QA-011: Alice builds vertical column at col 4: (1,4), (2,4), (3,4) and plays (4,4) sharing (0,4)
    state.board[1]![4]!.chipTeam = 0;
    state.board[2]![4]!.chipTeam = 0;
    state.board[3]![4]!.chipTeam = 0;
    state.players[0]!.hand[0] = "JD";
    state = playCard(state, "u1", "JD", 4, 4);

    expect(state.completedSequences).toHaveLength(2);
    expect(state.status).toBe("finished");
    expect(state.winnerTeamIndex).toBe(0);
    expect(state.finishReason).toBe("sequences");
  });

  it("QA-012: Dead card discard draws replacement and preserves turn (max 1 per turn)", () => {
    let state = makeTestMatch();
    const targetCard: CardCode = "2S";
    const positions = findCardPositions(state.board, targetCard);
    for (const p of positions) {
      state.board[p.row]![p.col]!.chipTeam = 1;
    }
    state.players[0]!.hand[0] = targetCard;

    state = discardDeadCard(state, "u1", targetCard);
    expect(state.currentTurnIndex).toBe(0); // Still Alice's turn!
    expect(state.players[0]!.hand).toHaveLength(7);
    expect(state.deadCardDiscardedThisTurn).toBe(true);

    // Cannot discard a second dead card in the same turn
    const targetCard2: CardCode = "3S";
    for (const p of findCardPositions(state.board, targetCard2)) {
      state.board[p.row]![p.col]!.chipTeam = 1;
    }
    state.players[0]!.hand[1] = targetCard2;
    expect(() => discardDeadCard(state, "u1", targetCard2)).toThrowError("one dead card");
  });

  it("QA-013: Reshuffles discard pile automatically when deck is empty", () => {
    let state = makeTestMatch();
    state.deck = [];
    state.discardPile = ["AH", "KH"];
    state.players[0]!.hand[0] = "JD";

    state = playCard(state, "u1", "JD", 5, 5);
    expect(state.players[0]!.hand).toHaveLength(7);
    expect(state.deck.length + state.discardPile.length).toBe(2);
  });

  it("Sanitizes state so opponent hand and hidden deck are never exposed", () => {
    const state = makeTestMatch();
    const view = sanitizeStateForPlayer(state, "u1");
    expect(view.myHand).toHaveLength(7);
    expect(view.players[1]!.handCount).toBe(7);
    expect((view.players[1] as unknown as { hand?: unknown }).hand).toBeUndefined();
    expect(view.deckRemainingCount).toBe(104 - 14);
  });
});
