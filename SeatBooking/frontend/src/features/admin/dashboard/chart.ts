import type { SeatCategory } from '@/features/admin/seat-maps/types';

/**
 * Chart colours come from the --chart-* tokens in index.css (validated palette).
 * Fixed per category, never by rank: hiding a category never repaints the others.
 */
export const CATEGORY_CHART: Record<SeatCategory, { label: string; color: string; textOnFill: string }> = {
  regular: { label: 'Regular', color: 'var(--chart-regular)', textOnFill: '#ffffff' },
  premium: { label: 'Premium', color: 'var(--chart-premium)', textOnFill: '#ffffff' },
  vip: { label: 'VIP', color: 'var(--chart-vip)', textOnFill: '#ffffff' },
  accessible: { label: 'Accessible', color: 'var(--chart-accessible)', textOnFill: '#ffffff' },
};

export const CHART = {
  accent: 'var(--chart-accent)',
  grid: 'var(--chart-grid)',
  axis: 'var(--chart-axis)',
  text: 'var(--chart-text)',
  surface: 'var(--chart-surface)',
} as const;

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

/** ₹1,23,456 */
export const money = (v: number) => inr.format(v);
/** ₹1.2L / ₹12K on axes and tiles */
export const moneyCompact = (v: number) => (Math.abs(v) < 10_000 ? inr.format(v) : `₹${compact.format(v)}`);
/** "5 Dec" */
export const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
/** "Sat, 5 Dec 2026" */
export const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const percent = (v: number) => `${v.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`;
