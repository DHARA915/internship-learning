/** Today as YYYY-MM-DD in the server's time zone. */
export const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** "9 Dec 2026" from a YYYY-MM-DD date. */
export const formatDay = (date: string) => DAY.format(new Date(`${String(date).slice(0, 10)}T00:00:00Z`));
