/** `%text%` for an `ILIKE`, with the characters that mean something to LIKE (`%`, `_`, `\`) made literal. */
export const escapeLike = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** SQL for "First Last" of the `e` (employees) table of a query. */
export const EMPLOYEE_NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
