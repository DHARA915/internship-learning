import type { ContractStatus } from '../types/contract.types';

/** Horilla status colours: row edge, legend dot and badge. */
export const STATUS_STYLE: Record<ContractStatus, { label: string; edge: string; dot: string; badge: string }> = {
  active: { label: 'Active', edge: 'border-l-online', dot: 'bg-online', badge: 'bg-success-soft text-success' },
  expired: { label: 'Expired', edge: 'border-l-destructive', dot: 'bg-destructive', badge: 'bg-danger-soft text-destructive' },
  draft: { label: 'Draft', edge: 'border-l-muted-foreground', dot: 'bg-muted-foreground', badge: 'bg-muted text-text-soft' },
  terminated: { label: 'Terminated', edge: 'border-l-foreground', dot: 'bg-foreground', badge: 'bg-foreground text-background' },
};
/** Legend / quick-filter order (as in Horilla). */
export const STATUS_ORDER: ContractStatus[] = ['terminated', 'expired', 'draft', 'active'];

/** 9100 → "9100.0", 8200.5 → "8200.5" (Horilla shows wages like this). */
export const formatWage = (value: number | null | undefined) => (value === null || value === undefined ? null : Number.isInteger(value) ? value.toFixed(1) : String(value));
