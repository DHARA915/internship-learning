export type SeatCategory = 'regular' | 'premium' | 'vip' | 'accessible';

/** List item (GET /api/seat-maps): no seats, just counts. */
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
  createdAt: string;
  updatedAt: string;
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

/** GET /api/seat-maps/:id */
export interface SeatMap extends SeatMapSummary {
  seats: Seat[];
}

/** What the editor sends on create (POST) and save (PUT): always the complete layout. */
export interface SeatMapInput {
  venueId: string;
  name: string;
  stageLabel: string;
  rows: number;
  cols: number;
  seats: { row: number; col: number; category: SeatCategory }[];
}
