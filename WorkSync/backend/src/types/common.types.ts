/** Postgres DATE columns come back as 'YYYY-MM-DD' strings (see config/database.ts). */
export type DateLike = string;
export interface NamedItem { id: number; name: string }
