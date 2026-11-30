import { toVenue, type Venue } from '../models/venue.model.js';
import venueRepository from '../repositories/venue.repository.js';
import AppError from '../utils/AppError.js';
import type { CreateVenueInput, UpdateVenueInput } from '../validators/venue.validator.js';

const notFound = () => AppError.notFound('Venue not found');

export const venueService = {
  async list(): Promise<Venue[]> {
    return (await venueRepository.findAll()).map(toVenue);
  },

  async get(id: string): Promise<Venue> {
    const row = await venueRepository.findById(id);
    if (!row) throw notFound();
    return toVenue(row);
  },

  async create(input: CreateVenueInput): Promise<Venue> {
    return toVenue(await venueRepository.create(input));
  },

  async update(id: string, input: UpdateVenueInput): Promise<Venue> {
    const row = await venueRepository.update(id, input);
    if (!row) throw notFound();
    return toVenue(row);
  },

  async remove(id: string): Promise<void> {
    if (!(await venueRepository.remove(id))) throw notFound();
  },
};

export default venueService;