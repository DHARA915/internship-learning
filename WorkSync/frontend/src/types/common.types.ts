export type ID = number;
export type Nullable<T> = T | null;
/** ISO date string, e.g. "2024-05-01". */
export type DateString = string;
/** Option for selects, radios and filters. */
export interface Option<V extends string | number = string> { value: V; label: string }
