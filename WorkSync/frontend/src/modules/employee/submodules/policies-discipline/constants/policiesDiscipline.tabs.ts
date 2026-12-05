import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type PolicyTab = 'policies' | 'faq' | 'disciplinary-actions' | 'penalty';

export interface PolicyTabConfig {
  value: PolicyTab;
  /** Tab label (Horilla). */
  label: string;
  /** Panel title in the grey bar. */
  title: string;
  description: string;
  /** Who sees the tab. */
  permission: string;
}

/** Horilla Employee → Policies & Discipline, in Horilla's order. Each tab is built one at a time. */
export const POLICY_TABS: PolicyTabConfig[] = [
  { value: 'policies', label: 'Policies', title: 'Policies', description: 'Create and manage company policies shared with employees.', permission: P.policy.view },
  { value: 'faq', label: 'FAQ', title: 'FAQ Categories', description: 'Common questions and answers, grouped by category.', permission: P.faq.view },
  { value: 'disciplinary-actions', label: 'Disciplinary Actions', title: 'Disciplinary Actions', description: 'Record and track disciplinary incidents for employees.', permission: P.disciplinaryAction.view },
  { value: 'penalty', label: 'Penalty', title: 'Penalties', description: 'Penalties applied to employees for late arrivals, early departures and leave.', permission: P.penalty.view },
];

/** Any of the tabs opens the page. */
export const POLICIES_DISCIPLINE_PERMISSION = POLICY_TABS.map((t) => t.permission);
