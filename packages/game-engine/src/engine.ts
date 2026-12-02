import type {
  BoardCell,
  CardCode,
  ChipColor,
  SanitizedGameState,
  SequenceLine,
} from "@sequence/shared-types";
import { createInitialBoard, findCardPositions, isCornerCell } from "./boardLayout.js";
import {
  createDoubleDeck,
  getInitialHandSize,
  isOneEyedJack,
  isTwoEyedJack,
  shuffleDeck,
} from "./deck.js";
import { detectNewSequences } from "./sequenceDetector.js";

export interface EnginePlayer {
  userId: string;
  username: string;
  seatIndex: number;
  teamIndex: number;
  chipColor: ChipColor;
  hand: CardCode[];
  connected: boolean;
}

export interface InternalGameState {
  matchId: string;
  mode: "1v1" | "3p" | "2v2";
  status: "active" | "finished" | "abandoned";
  board: BoardCell[][];
  players: EnginePlayer[];
  deck: CardCode[];
  discardPile: CardCode[];
  currentTurnIndex: number;
  sequencesRequired: number;
  completedSequences: SequenceLine[];
  deadCardDiscardedThisTurn: boolean;
  winnerTeamIndex: number | null;
  finishReason: "sequences" | "forfeit" | "disconnect" | "draw" | null;
  lastMove: SanitizedGameState["lastMove"];
}

export class GameRuleError extends Error {
  constructor(
    public readonly code:
      | "GAME_NOT_ACTIVE"
      | "NOT_YOUR_TURN"
      | "INVALID_CARD"
      | "CELL_OCCUPIED"
      | "INVALID_TARGET"
      | "CANNOT_REMOVE_LOCKED_CHIP"
      | "NOT_A_DEAD_CARD"
      | "DEAD_CARD_ALREADY_DISCARDED",
    message: string
  ) {
    super(message);
    this.name = "GameRuleError";
  }
}

export interface CreateMatchInput {
  matchId: string;
  mode: "1v1" | "3p" | "2v2";
  players: Array<{
    userId: string;
    username: string;
    seatIndex: number;
    teamIndex: number;
    chipColor: ChipColor;
  }>;
  customDeck?: CardCode[];
  startingTurnIndex?: number;
}

export function createMatchState(input: CreateMatchInput): InternalGameState {
  const deck = input.customDeck ? [...input.customDeck] : shuffleDeck(createDoubleDeck());
  const handSize = getInitialHandSize(input.players.length);

  const players: EnginePlayer[] = input.players.map((p) => {
    const hand = deck.splice(0, handSize);
    return {
      ...p,
      hand,
      connected: true,
    };
  });

  const uniqueTeams = new Set(players.map((p) => p.teamIndex)).size;
  const sequencesRequired = uniqueTeams === 3 ? 1 : 2;

  return {
    matchId: input.matchId,
    mode: input.mode,
    status: "active",
    board: createInitialBoard(),
    players,
    deck,
    discardPile: [],
    currentTurnIndex: input.startingTurnIndex ?? 0,
    sequencesRequired,
    completedSequences: [],
    deadCardDiscardedThisTurn: false,
    winnerTeamIndex: null,
    finishReason: null,
    lastMove: null,
  };
}

export function isDeadCard(board: BoardCell[][], card: CardCode): boolean {
  if (isTwoEyedJack(card) || isOneEyedJack(card)) {
    return false;
  }
  const positions = findCardPositions(board, card);
  return positions.length > 0 && positions.every((pos) => board[pos.row]?.[pos.col]?.chipTeam !== null);
}

function drawCard(state: InternalGameState): CardCode | null {
  if (state.deck.length === 0 && state.discardPile.length > 0) {
    state.deck = shuffleDeck(state.discardPile);
    state.discardPile = [];
  }
  return state.deck.shift() ?? null;
}

function cloneBoard(board: BoardCell[][]): BoardCell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

function cloneState(state: InternalGameState): InternalGameState {
  return {
    ...state,
    board: cloneBoard(state.board),
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    deck: [...state.deck],
    discardPile: [...state.discardPile],
    completedSequences: state.completedSequences.map((s) => ({
      teamIndex: s.teamIndex,
      cells: s.cells.map((c) => ({ ...c })),
    })),
  };
}

export function discardDeadCard(
  prevState: InternalGameState,
  userId: string,
  card: CardCode
): InternalGameState {
  if (prevState.status !== "active") {
    throw new GameRuleError("GAME_NOT_ACTIVE", "Match is already finished.");
  }
  const state = cloneState(prevState);
  const currentPlayer = state.players[state.currentTurnIndex];
  if (!currentPlayer || currentPlayer.userId !== userId) {
    throw new GameRuleError("NOT_YOUR_TURN", "It is not your turn.");
  }
  if (state.deadCardDiscardedThisTurn) {
    throw new GameRuleError(
      "DEAD_CARD_ALREADY_DISCARDED",
      "Only one dead card may be discarded per turn."
    );
  }
  const cardIdx = currentPlayer.hand.indexOf(card);
  if (cardIdx === -1) {
    throw new GameRuleError("INVALID_CARD", "Card is not in your hand.");
  }
  if (!isDeadCard(state.board, card)) {
    throw new GameRuleError("NOT_A_DEAD_CARD", "This card still has an open space on the board.");
  }

  currentPlayer.hand.splice(cardIdx, 1);
  state.discardPile.push(card);
  const replacement = drawCard(state);
  if (replacement) {
    currentPlayer.hand.push(replacement);
  }
  state.deadCardDiscardedThisTurn = true;
  state.lastMove = {
    userId,
    action: "dead_discard",
    card,
  };

  return state;
}

export function playCard(
  prevState: InternalGameState,
  userId: string,
  card: CardCode,
  row: number,
  col: number
): InternalGameState {
  if (prevState.status !== "active") {
    throw new GameRuleError("GAME_NOT_ACTIVE", "Match is already finished.");
  }
  const state = cloneState(prevState);
  const currentPlayer = state.players[state.currentTurnIndex];
  if (!currentPlayer || currentPlayer.userId !== userId) {
    throw new GameRuleError("NOT_YOUR_TURN", "It is not your turn.");
  }

  const cardIdx = currentPlayer.hand.indexOf(card);
  if (cardIdx === -1) {
    throw new GameRuleError("INVALID_CARD", "Card is not in your hand.");
  }

  const targetCell = state.board[row]?.[col];
  if (!targetCell || isCornerCell(row, col)) {
    throw new GameRuleError("INVALID_TARGET", "Cannot play on corner or out-of-bounds cell.");
  }

  let action: "play" | "wild" | "remove" = "play";

  if (isOneEyedJack(card)) {
    action = "remove";
    if (targetCell.chipTeam === null || targetCell.chipTeam === currentPlayer.teamIndex) {
      throw new GameRuleError("INVALID_TARGET", "One-eyed Jack must target an opponent's chip.");
    }
    if (targetCell.locked) {
      throw new GameRuleError(
        "CANNOT_REMOVE_LOCKED_CHIP",
        "Cannot remove a chip that belongs to a completed sequence."
      );
    }
    targetCell.chipTeam = null;
  } else if (isTwoEyedJack(card)) {
    action = "wild";
    if (targetCell.chipTeam !== null) {
      throw new GameRuleError("CELL_OCCUPIED", "Target cell is already occupied.");
    }
    targetCell.chipTeam = currentPlayer.teamIndex;
  } else {
    if (targetCell.card !== card) {
      throw new GameRuleError("INVALID_TARGET", "Target cell does not match the played card.");
    }
    if (targetCell.chipTeam !== null) {
      throw new GameRuleError("CELL_OCCUPIED", "Target cell is already occupied.");
    }
    targetCell.chipTeam = currentPlayer.teamIndex;
  }

  // Remove played card & push to discard
  currentPlayer.hand.splice(cardIdx, 1);
  state.discardPile.push(card);

  // Check for newly completed sequences if a chip was placed
  if (action !== "remove") {
    const newSequences = detectNewSequences(
      state.board,
      currentPlayer.teamIndex,
      row,
      col,
      state.completedSequences
    );
    for (const seq of newSequences) {
      state.completedSequences.push(seq);
      for (const pos of seq.cells) {
        const cell = state.board[pos.row]?.[pos.col];
        if (cell && !isCornerCell(pos.row, pos.col)) {
          cell.locked = true;
        }
      }
    }

    const teamSequenceCount = state.completedSequences.filter(
      (s) => s.teamIndex === currentPlayer.teamIndex
    ).length;

    if (teamSequenceCount >= state.sequencesRequired) {
      state.status = "finished";
      state.winnerTeamIndex = currentPlayer.teamIndex;
      state.finishReason = "sequences";
      state.lastMove = { userId, action, card, row, col };
      return state;
    }
  }

  // Draw replacement card
  const drawn = drawCard(state);
  if (drawn) {
    currentPlayer.hand.push(drawn);
  }

  // Advance turn
  state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;
  state.deadCardDiscardedThisTurn = false;
  state.lastMove = { userId, action, card, row, col };

  // Check draw condition if no player has cards left
  const anyPlayerHasCards = state.players.some((p) => p.hand.length > 0);
  if (!anyPlayerHasCards && state.deck.length === 0 && state.discardPile.length === 0) {
    state.status = "finished";
    state.finishReason = "draw";
  }

  return state;
}

export function sanitizeStateForPlayer(
  state: InternalGameState,
  viewerUserId: string
): SanitizedGameState {
  const viewer = state.players.find((p) => p.userId === viewerUserId);
  const currentTurnPlayer = state.players[state.currentTurnIndex];

  return {
    matchId: state.matchId,
    mode: state.mode,
    status: state.status,
    board: state.board,
    players: state.players.map((p) => ({
      userId: p.userId,
      username: p.username,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      chipColor: p.chipColor,
      handCount: p.hand.length,
      connected: p.connected,
    })),
    myHand: viewer ? [...viewer.hand] : [],
    myUserId: viewerUserId,
    currentTurnUserId: currentTurnPlayer?.userId ?? "",
    sequencesRequired: state.sequencesRequired,
    completedSequences: state.completedSequences,
    discardPileTop: state.discardPile[state.discardPile.length - 1] ?? null,
    deckRemainingCount: state.deck.length,
    deadCardDiscardedThisTurn: state.deadCardDiscardedThisTurn,
    winnerTeamIndex: state.winnerTeamIndex,
    finishReason: state.finishReason,
    lastMove: state.lastMove,
  };
}
