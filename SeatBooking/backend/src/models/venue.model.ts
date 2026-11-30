/** Row as stored in the database (snake_case). */
export interface VenueRow {
  id: string;
  name: string;
  city: string;
  address: string | null;
  image_url: string | null;
  created_at: Date;
  updated_at: Date;
}

/** Shape sent to clients (camelCase). */
export interface Venue {
  id: string;
  name: string;
  city: string;
  address: string | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const toVenue = (r: VenueRow): Venue => ({
  id: r.id,
  name: r.name,
  city: r.city,
  address: r.address,
  imageUrl: r.image_url,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});