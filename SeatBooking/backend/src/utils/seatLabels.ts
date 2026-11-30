/**
 * Seat labelling rules (the frontend editor uses the same rules for its live preview):
 *  - rows that contain at least one seat get letters top to bottom: A, B, ... Z, AA, AB ...
 *    (an empty row is a walkway and is skipped, so the letters stay continuous)
 *  - seats are numbered 1..n from left to right inside their row (empty cells are aisles)
 *  - label = row letter + number, e.g. "C7"
 */
export interface GridSeat { row: number; col: number }
export interface LabelledSeat extends GridSeat { rowLabel: string; seatNumber: number; label: string }

/** 0 -> "A", 25 -> "Z", 26 -> "AA" */
export function rowLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function labelSeats<T extends GridSeat>(seats: readonly T[]): (T & LabelledSeat)[] {
  const sorted = [...seats].sort((a, b) => a.row - b.row || a.col - b.col);
  const out: (T & LabelledSeat)[] = [];
  let letterIndex = -1;
  let currentRow = -1;
  let number = 0;
  for (const seat of sorted) {
    if (seat.row !== currentRow) {
      currentRow = seat.row;
      letterIndex += 1;
      number = 0;
    }
    number += 1;
    const rowLabel = rowLetter(letterIndex);
    out.push({ ...seat, rowLabel, seatNumber: number, label: `${rowLabel}${number}` });
  }
  return out;
}
