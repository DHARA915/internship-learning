import type { ID } from './common.types';

/** Paginated list response. */
export interface Paged<T> {
  data: T[];
  total: number;
  page: number;
  per_page: number;
}

export type SortOrder = 'asc' | 'desc';

/** Common query params for list endpoints. */
export interface ListParams {
  page?: number;
  per_page?: number;
  sort?: string;
  order?: SortOrder;
  search?: string;
}

/** Error body returned by the API. */
export interface ApiErrorBody {
  message: string;
  errors?: Record<string, string>;
  /** Machine-readable reason, e.g. PASSWORD_CHANGE_REQUIRED. */
  code?: string;
}

export interface DeleteResult { deleted: number }
export interface BulkIds { ids: ID[] }
