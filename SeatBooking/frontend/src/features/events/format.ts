const dateFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "Sat, 12 Dec 2026" */
export const formatEventDate = (iso: string) => dateFmt.format(new Date(iso));
/** "6:30 pm" */
export const formatEventTime = (iso: string) => timeFmt.format(new Date(iso));
/** "6:30 pm – 9:00 pm" */
export const formatTimeRange = (startIso: string, endIso: string) => `${formatEventTime(startIso)} – ${formatEventTime(endIso)}`;
/** "₹250" / "₹99.50" */
export const formatPrice = (amount: number) => money.format(amount);
/** 150 -> "2h 30m" */
export const formatDuration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || '0m';
};
