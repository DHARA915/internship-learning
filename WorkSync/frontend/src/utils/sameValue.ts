/** JSON text with object keys sorted, so equal values match whatever order their keys came in (Postgres jsonb sorts them). */
const stable = (value: unknown): string => JSON.stringify(value, (_k, item: unknown) =>
  item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([key], [currentKey]) => key.localeCompare(currentKey))) : item);

/** Deep equality for plain JSON values (preferences, column layouts …). */
export const sameValue = (first: unknown, second: unknown) => stable(first) === stable(second);
export { stable as stableJson };
