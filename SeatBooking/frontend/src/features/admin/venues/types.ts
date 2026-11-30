export interface Venue {
  id: string;
  name: string;
  city: string;
  address: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What the create and edit form sends. Empty address/imageUrl are turned into null by the backend. */
export interface VenueInput {
  name: string;
  city: string;
  address: string;
  imageUrl: string;
}