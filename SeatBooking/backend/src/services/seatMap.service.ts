import { toSeat, toSeatMapSummary, type SeatMap, type SeatMapSummary } from '../models/seatMap.model.js';
import seatMapRepository, { type SeatMapWrite } from '../repositories/seatMap.repository.js';
import AppError from '../utils/AppError.js';
import { labelSeats } from '../utils/seatLabels.js';
import type { SeatMapInput } from '../validators/seatMap.validator.js';

const notFound = () => AppError.notFound('Seat map not found');

/** Adds row letters, seat numbers and labels ("A1") to the seats the admin drew. */
const toWrite = (input: SeatMapInput): SeatMapWrite => ({ ...input, seats: labelSeats(input.seats) });

export const seatMapService = {
  async list(filter: { venueId?: string } = {}): Promise<SeatMapSummary[]> {
    return (await seatMapRepository.findAll(filter)).map(toSeatMapSummary);
  },

  /** Summary + every seat, for the editor (and later the booking screen). */
  async get(id: string): Promise<SeatMap> {
    const row = await seatMapRepository.findById(id);
    if (!row) throw notFound();
    const seats = await seatMapRepository.findSeats(id);
    return { ...toSeatMapSummary(row), seats: seats.map(toSeat) };
  },

  async create(input: SeatMapInput): Promise<SeatMap> {
    const row = await seatMapRepository.create(toWrite(input));
    return this.get(row.id);
  },

  async update(id: string, input: SeatMapInput): Promise<SeatMap> {
    const row = await seatMapRepository.replace(id, toWrite(input));
    if (!row) throw notFound();
    return this.get(id);
  },

  async remove(id: string): Promise<void> {
    if (!(await seatMapRepository.remove(id))) throw notFound();
  },
};

export default seatMapService;
