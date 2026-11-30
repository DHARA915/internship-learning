import type { SeatCategory } from './types';

interface CategoryStyle {
  value: SeatCategory;
  label: string;
  /** cell / chip classes, colours come from the --seat-* tokens in index.css */
  className: string;
  /** small colour dot for legends */
  dotClassName: string;
}

export const SEAT_CATEGORIES: CategoryStyle[] = [
  { value: 'regular', label: 'Regular', className: 'bg-seat-regular text-seat-regular-ink border-seat-regular-ink/30', dotClassName: 'bg-seat-regular-ink' },
  { value: 'premium', label: 'Premium', className: 'bg-seat-premium text-seat-premium-ink border-seat-premium-ink/30', dotClassName: 'bg-seat-premium-ink' },
  { value: 'vip', label: 'VIP', className: 'bg-seat-vip text-seat-vip-ink border-seat-vip-ink/30', dotClassName: 'bg-seat-vip-ink' },
  { value: 'accessible', label: 'Accessible', className: 'bg-seat-accessible text-seat-accessible-ink border-seat-accessible-ink/30', dotClassName: 'bg-seat-accessible-ink' },
];

export const CATEGORY_BY_VALUE = Object.fromEntries(SEAT_CATEGORIES.map((c) => [c.value, c])) as Record<SeatCategory, CategoryStyle>;
