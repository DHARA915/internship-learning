import { Briefcase, Clock, FileText, UserCheck } from 'lucide-react';
import type { DashboardWidget, StatTone } from '@/components/common/dashboard';
import type { DashboardView } from '../types/dashboard.types';

/** Icon and colour of each request card. */
export const CARD_STYLE: Record<string, { icon: typeof FileText; tone: StatTone }> = {
  document_requests: { icon: FileText, tone: 'blue' }, work_type_requests: { icon: Briefcase, tone: 'blue' },
  shift_requests: { icon: Clock, tone: 'amber' }, shift_allocations: { icon: UserCheck, tone: 'green' },
};

/** Charts that fill a whole row when there is room. */
export const WIDE = new Set(['job_positions', 'position_headcount', 'my_week']);

/** The widgets each dashboard has (Horilla "Customize Dashboard" lists the charts). Personal has no charts of the company. */
export const WIDGETS: Record<DashboardView, DashboardWidget[]> = {
  company: [
    { key: 'work_types', label: 'Work Type Distribution' }, { key: 'shifts', label: 'Shift Distribution' }, { key: 'departments', label: 'Department Distribution' },
    { key: 'per_manager', label: 'Employees Per Reporting Manager' }, { key: 'turnover', label: 'Hire vs Turnover' }, { key: 'job_positions', label: 'Job Position Headcount by Department' },
  ],
  team: [
    { key: 'work_types', label: 'Work Type Distribution' }, { key: 'shifts', label: 'Shift Distribution' }, { key: 'departments', label: 'Department Distribution' },
    { key: 'per_manager', label: 'Employees Per Reporting Manager' }, { key: 'turnover', label: 'Hire vs Turnover' }, { key: 'position_headcount', label: 'Headcount by Job Position' },
  ],
  personal: [{ key: 'my_week', label: 'My Week' }, { key: 'my_rotations', label: 'My Rotations' }],
};

export const TITLE: Record<DashboardView, string> = { company: 'Employee Dashboard', team: 'Team Dashboard', personal: 'My Dashboard' };
export const SCOPE_NOTE: Record<DashboardView, string> = { company: '', team: 'Your team: you and the people who report to you.', personal: 'Your own requests, schedule and documents.' };
