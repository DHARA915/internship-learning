import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type PolicyTab = 'policies' | 'faq' | 'disciplinary-actions' | 'penalty';

export interface PolicyTabConfig {
  value: PolicyTab;
  /** Tab label (Horilla). */
  label: string;
  /** Panel title. */
  title: string;
  /** Who sees the tab. */
  permission: string;
}

/** Search box of the tab toolbars: Horilla's smaller 240×34 (the colours come from SearchInput). */
export const TOOLBAR_SEARCH_CLASS = 'h-[34px] sm:w-[240px]';

/** Horilla Employee → Policies & Discipline, in Horilla's order. Each tab is built one at a time. */
export const POLICY_TABS: PolicyTabConfig[] = [
  { value: 'policies', label: 'Policies', title: 'Policies', permission: P.policy.view },
  { value: 'faq', label: 'FAQ', title: 'FAQ Categories', permission: P.faq.view },
  { value: 'disciplinary-actions', label: 'Disciplinary Actions', title: 'Disciplinary Actions', permission: P.disciplinaryAction.view },
  { value: 'penalty', label: 'Penalty', title: 'Penalties', permission: P.penalty.view },
];

/** Any of the tabs opens the page. */
export const POLICIES_DISCIPLINE_PERMISSION = POLICY_TABS.map((tab) => tab.permission);
