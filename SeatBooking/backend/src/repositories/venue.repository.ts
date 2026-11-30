import pool from '../config/db.js';
import type { VenueRow } from '../models/venue.model.js';
import AppError from '../utils/AppError.js';
import type { CreateVenueInput, UpdateVenueInput } from '../validators/venue.validator.js';

const COLUMNS = 'id, name, city, address, image_url, created_at, updated_at';

// API field -> database column (whitelist: only these can ever appear in the UPDATE statement)
const UPDATABLE = { name: 'name', city: 'city', address: 'address', imageUrl: 'image_url' } as const;

const duplicate = () => AppError.conflict('A venue with this name already exists in this city');

export const venueRepository = {
  async findAll(): Promise<VenueRow[]> {
    const { rows } = await pool.query<VenueRow>(`SELECT ${COLUMNS} FROM venues ORDER BY lower(name), lower(city)`);
    return rows;
  },

  async findById(id: string): Promise<VenueRow | undefined> {
    const { rows } = await pool.query<VenueRow>(`SELECT ${COLUMNS} FROM venues WHERE id = $1`, [id]);
    return rows[0];
  },

  async create(data: CreateVenueInput): Promise<VenueRow> {
    try {
      const { rows } = await pool.query<VenueRow>(
        `INSERT INTO venues (name, city, address, image_url) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
        [data.name, data.city, data.address ?? null, data.imageUrl ?? null],
      );
      return rows[0]!;
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw duplicate();
      throw err;
    }
  },

  /** Updates only the fields that were sent. Returns undefined when the venue does not exist. */
  async update(id: string, patch: UpdateVenueInput): Promise<VenueRow | undefined> {
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [field, column] of Object.entries(UPDATABLE)) {
      const value = (patch as Record<string, unknown>)[field];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (sets.length === 0) return this.findById(id);

    values.push(id);
    try {
      const { rows } = await pool.query<VenueRow>(
        `UPDATE venues SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING ${COLUMNS}`,
        values,
      );
      return rows[0];
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw duplicate();
      throw err;
    }
  },

  /** Returns false when the venue does not exist. */
  async remove(id: string): Promise<boolean> {
    try {
      const { rowCount } = await pool.query('DELETE FROM venues WHERE id = $1', [id]);
      return (rowCount ?? 0) > 0;
    } catch (err) {
      // Later modules (seat maps, events) reference venues. Block deleting a venue that is in use.
      if ((err as { code?: string }).code === '23503') {
        throw AppError.conflict('This venue is used by seat maps or events and cannot be deleted');
      }
      throw err;
    }
  },
};

export default venueRepository;