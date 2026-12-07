/** Today as YYYY-MM-DD in the server's time zone. */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** "9 Dec 2026" from a YYYY-MM-DD date. */
export const formatDay = (d: string) => DAY.format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`));
