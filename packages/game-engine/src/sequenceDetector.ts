import type { BoardCell, SequenceLine } from "@sequence/shared-types";
import { isCornerCell } from "./boardLayout.js";

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],  // Horizontal
  [1, 0],  // Vertical
  [1, 1],  // Diagonal down-right
  [1, -1], // Diagonal down-left
];

function cellBelongsToTeam(cell: BoardCell, teamIndex: number): boolean {
  return isCornerCell(cell.row, cell.col) || cell.chipTeam === teamIndex;
}

/**
 * Detects newly formed 5-in-a-row sequences for `teamIndex` after placing a chip at (placedRow, placedCol).
 * Enforces the official Sequence rule: a new sequence may share at most 1 chip with any existing sequence
 * of the same team (cannot simply extend a 5-chip line to 6 to count as 2 sequences).
 */
export function detectNewSequences(
  board: BoardCell[][],
  teamIndex: number,
  placedRow: number,
  placedCol: number,
  existingSequences: ReadonlyArray<SequenceLine>
): SequenceLine[] {
  const newlyFound: SequenceLine[] = [];
  const teamExisting = existingSequences.filter((s) => s.teamIndex === teamIndex);

  for (const [dr, dc] of DIRECTIONS) {
    // Collect the maximal contiguous line of team chips passing through (placedRow, placedCol)
    const line: Array<{ row: number; col: number }> = [];

    // Walk backwards
    let r = placedRow - dr;
    let c = placedCol - dc;
    const backward: Array<{ row: number; col: number }> = [];
    while (r >= 0 && r < 10 && c >= 0 && c < 10) {
      const cell = board[r]?.[c];
      if (!cell || !cellBelongsToTeam(cell, teamIndex)) break;
      backward.push({ row: r, col: c });
      r -= dr;
      c -= dc;
    }
    backward.reverse();
    line.push(...backward, { row: placedRow, col: placedCol });

    // Walk forwards
    r = placedRow + dr;
    c = placedCol + dc;
    while (r >= 0 && r < 10 && c >= 0 && c < 10) {
      const cell = board[r]?.[c];
      if (!cell || !cellBelongsToTeam(cell, teamIndex)) break;
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    if (line.length < 5) continue;

    // Slide a 5-cell window along this contiguous line
    for (let start = 0; start <= line.length - 5; start++) {
      const windowCells = line.slice(start, start + 5);
      // Must include the newly placed chip
      const includesPlaced = windowCells.some((p) => p.row === placedRow && p.col === placedCol);
      if (!includesPlaced) continue;

      // Check overlap with all existing + newly found sequences for this team
      const allTeamSeqs = [...teamExisting, ...newlyFound];
      const violatesOverlap = allTeamSeqs.some((seq) => {
        const sharedCount = windowCells.filter((w) =>
          seq.cells.some((sc) => sc.row === w.row && sc.col === w.col)
        ).length;
        return sharedCount > 1;
      });

      if (!violatesOverlap) {
        newlyFound.push({
          teamIndex,
          cells: windowCells,
        });
        // A single placement in one direction can form at most 1 valid new sequence
        // (unless the line is >= 9 cells long, which would require 2 separate windows;
        // continuing the loop naturally handles a 9-cell bridge!).
      }
    }
  }

  return newlyFound;
}
