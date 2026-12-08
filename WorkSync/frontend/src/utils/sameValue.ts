/** JSON text with object keys sorted, so equal values match whatever order their keys came in (Postgres jsonb sorts them). */
const stable = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([key], [currentKey]) => key.localeCompare(currentKey))) : x);

/** Deep equality for plain JSON values (preferences, column layouts …). */
export const sameValue = (a: unknown, b: unknown) => stable(a) === stable(b);
export { stable as stableJson };
