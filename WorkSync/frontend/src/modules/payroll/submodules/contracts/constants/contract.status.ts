import type { BadgeTone } from '@/components/ui/badge';
import type { ContractStatus } from '../types/contract.types';

/** Horilla status colours: row edge, legend dot and the `Badge` tone. */
export const STATUS_STYLE: Record<ContractStatus, { label: string; edge: string; dot: string; tone: BadgeTone }> = {
  active: { label: 'Active', edge: 'border-l-online', dot: 'bg-online', tone: 'success' },
  expired: { label: 'Expired', edge: 'border-l-destructive', dot: 'bg-destructive', tone: 'danger' },
  draft: { label: 'Draft', edge: 'border-l-muted-foreground', dot: 'bg-muted-foreground', tone: 'neutral' },
  terminated: { label: 'Terminated', edge: 'border-l-foreground', dot: 'bg-foreground', tone: 'inverse' },
};
/** Legend / quick-filter order (as in Horilla). */
export const STATUS_ORDER: ContractStatus[] = ['terminated', 'expired', 'draft', 'active'];

/** 9100 → "9100.0", 8200.5 → "8200.5" (Horilla shows wages like this). */
export const formatWage = (value: number | null | undefined) => (value === null || value === undefined ? null : Number.isInteger(value) ? value.toFixed(1) : String(value));

/** Expired and Terminated contracts are history (payslips were made from them): they cannot be edited or changed any more. */
export const isEnded = (status: ContractStatus) => status === 'expired' || status === 'terminated';

/** The statuses a contract may be moved to from its current one (its own first). The server enforces the same rules and says why when one is refused. */
export const statusChoices = (current: ContractStatus): ContractStatus[] => {
  if (current === 'draft') return ['draft', 'active'];
  if (current === 'active') return ['active', 'draft', 'expired', 'terminated'];
  return [current];
};

/** What the confirmation says before a status changes: what happens to the contract and what follows. */
export function statusChangeMessage(name: string, to: ContractStatus): string {
  if (to === 'active') return `Make "${name}" Active? It counts for pay from its start date, and payslips are made from it.`;
  if (to === 'draft') return `Move "${name}" back to Draft? It stops counting for pay until it is Active again. This is only possible while no payslip was made from it.`;
  return `Mark "${name}" as ${STATUS_STYLE[to].label}? It ends the contract: it can't be edited or changed again, and its payslips stay as they are. A new contract has to be created after it.`;
}
