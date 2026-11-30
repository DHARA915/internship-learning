import type { Seat, SeatCategory, SeatMapInput } from './types';

/** Same limits as the backend (models/seatMap.model.ts). */
export const MAX_ROWS = 30;
export const MAX_COLS = 40;

/** grid[row][col] = category of the seat on that cell, or null for an aisle / empty cell. */
export type Grid = (SeatCategory | null)[][];

export const emptyGrid = (rows: number, cols: number): Grid =>
  Array.from({ length: rows }, () => Array<SeatCategory | null>(cols).fill(null));

export const filledGrid = (rows: number, cols: number, category: SeatCategory): Grid =>
  Array.from({ length: rows }, () => Array<SeatCategory | null>(cols).fill(category));

/** New size, keeping every seat that still fits. */
export const resizeGrid = (grid: Grid, rows: number, cols: number): Grid =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => grid[r]?.[c] ?? null));

export const gridFromSeats = (rows: number, cols: number, seats: Pick<Seat, 'row' | 'col' | 'category'>[]): Grid => {
  const grid = emptyGrid(rows, cols);
  for (const s of seats) if (grid[s.row]) grid[s.row]![s.col] = s.category;
  return grid;
};

export const seatsFromGrid = (grid: Grid): SeatMapInput['seats'] =>
  grid.flatMap((cells, row) => cells.flatMap((category, col) => (category ? [{ row, col, category }] : [])));

/** 0 -> "A", 25 -> "Z", 26 -> "AA" (mirrors backend utils/seatLabels.ts) */
export function rowLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export interface GridLabels {
  /** letter per grid row, null for an empty row (walkway) */
  rowLabels: (string | null)[];
  /** seat number per cell ("row:col" -> 7) */
  numbers: Map<string, number>;
}

/**
 * Live preview of the labels the server will give (backend utils/seatLabels.ts):
 * rows with seats get A, B, C... top to bottom (empty rows are skipped),
 * seats are numbered 1..n left to right (aisles are skipped).
 */
export function labelGrid(grid: Grid): GridLabels {
  const rowLabels: (string | null)[] = [];
  const numbers = new Map<string, number>();
  let letter = 0;
  grid.forEach((cells, row) => {
    let n = 0;
    cells.forEach((cat, col) => { if (cat) numbers.set(`${row}:${col}`, ++n); });
    rowLabels.push(n > 0 ? rowLetter(letter++) : null);
  });
  return { rowLabels, numbers };
}

export function countByCategory(grid: Grid): Record<SeatCategory, number> {
  const counts: Record<SeatCategory, number> = { regular: 0, premium: 0, vip: 0, accessible: 0 };
  for (const cells of grid) for (const cat of cells) if (cat) counts[cat] += 1;
  return counts;
}
