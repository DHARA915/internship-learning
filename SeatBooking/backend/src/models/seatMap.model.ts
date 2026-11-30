export const SEAT_CATEGORIES = ['regular', 'premium', 'vip', 'accessible'] as const;
export type SeatCategory = (typeof SEAT_CATEGORIES)[number];

/** Grid limits, also enforced by CHECK constraints in the migration. */
export const SEAT_MAP_LIMITS = { maxRows: 30, maxCols: 40 } as const;

/** seat_maps row + venue name and seat counts (joined by the repository). */
export interface SeatMapRow {
  id: string;
  venue_id: string;
  venue_name: string;
  venue_city: string;
  name: string;
  stage_label: string;
  rows_count: number;
  cols_count: number;
  seat_count: number;
  category_counts: Partial<Record<SeatCategory, number>>;
  created_at: Date;
  updated_at: Date;
}

export interface SeatRow {
  id: string;
  row_index: number;
  col_index: number;
  row_label: string;
  seat_number: number;
  label: string;
  category: SeatCategory;
}

/** Shape sent to clients (camelCase). */
export interface SeatMapSummary {
  id: string;
  venueId: string;
  venueName: string;
  venueCity: string;
  name: string;
  stageLabel: string;
  rows: number;
  cols: number;
  seatCount: number;
  categoryCounts: Record<SeatCategory, number>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Seat {
  id: string;
  row: number;
  col: number;
  rowLabel: string;
  number: number;
  label: string;
  category: SeatCategory;
}

export interface SeatMap extends SeatMapSummary {
  seats: Seat[];
}

export const toSeatMapSummary = (r: SeatMapRow): SeatMapSummary => ({
  id: r.id,
  venueId: r.venue_id,
  venueName: r.venue_name,
  venueCity: r.venue_city,
  name: r.name,
  stageLabel: r.stage_label,
  rows: r.rows_count,
  cols: r.cols_count,
  seatCount: r.seat_count,
  // always send every category, 0 when unused
  categoryCounts: Object.fromEntries(SEAT_CATEGORIES.map((c) => [c, r.category_counts[c] ?? 0])) as Record<SeatCategory, number>,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toSeat = (s: SeatRow): Seat => ({
  id: s.id,
  row: s.row_index,
  col: s.col_index,
  rowLabel: s.row_label,
  number: s.seat_number,
  label: s.label,
  category: s.category,
});
