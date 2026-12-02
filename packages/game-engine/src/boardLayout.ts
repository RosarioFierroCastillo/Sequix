import type { BoardCell, CardCode } from "@sequence/shared-types";

/**
 * Official 10x10 Sequence Board Layout.
 * - 4 corners are "FREE" (wild for all teams).
 * - Each of the 48 non-Jack cards appears exactly twice.
 */
export const OFFICIAL_BOARD_LAYOUT: ReadonlyArray<ReadonlyArray<CardCode | "FREE">> = [
  ["FREE", "2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "FREE"],
  ["6C", "5C", "4C", "3C", "2C", "AH", "KH", "QH", "10H", "10S"],
  ["7C", "AS", "2D", "3D", "4D", "5D", "6D", "7D", "9H", "QS"],
  ["8C", "KS", "6C", "5C", "4C", "3C", "2C", "8D", "8H", "KS"],
  ["9C", "QS", "7C", "6H", "5H", "4H", "AH", "9D", "7H", "AS"],
  ["10C", "10S", "8C", "7H", "2H", "3H", "KH", "10D", "6H", "2D"],
  ["QC", "9S", "9C", "8H", "9H", "10H", "QH", "QD", "5H", "3D"],
  ["KC", "8S", "10C", "QC", "KC", "AC", "AD", "KD", "4H", "4D"],
  ["AC", "7S", "6S", "5S", "4S", "3S", "2S", "2H", "3H", "5D"],
  ["FREE", "AD", "KD", "QD", "10D", "9D", "8D", "7D", "6D", "FREE"],
];

export function createInitialBoard(): BoardCell[][] {
  return OFFICIAL_BOARD_LAYOUT.map((row, r) =>
    row.map((card, c) => ({
      row: r,
      col: c,
      card,
      chipTeam: null,
      locked: false,
    }))
  );
}

export function isCornerCell(row: number, col: number): boolean {
  return (row === 0 || row === 9) && (col === 0 || col === 9);
}

export function findCardPositions(board: BoardCell[][], card: CardCode): Array<{ row: number; col: number }> {
  const positions: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < 10; r++) {
    const rowCells = board[r];
    if (!rowCells) continue;
    for (let c = 0; c < 10; c++) {
      if (rowCells[c]?.card === card) {
        positions.push({ row: r, col: c });
      }
    }
  }
  return positions;
}
