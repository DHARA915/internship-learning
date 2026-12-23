import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { ProjectStatus } from '../types/project.types';

/** A project's status and its colour: Ongoing green, On Hold amber, Completed grey, Cancelled red. */
export const PROJECT_STATUS: Record<ProjectStatus, { label: string; state: StateName }> = {
  ongoing: { label: 'Ongoing', state: 'confirmed' },
  on_hold: { label: 'On Hold', state: 'pending' },
  completed: { label: 'Completed', state: 'none' },
  cancelled: { label: 'Cancelled', state: 'rejected' },
};

export const PROJECT_STATUS_OPTIONS = (Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((status) => ({ value: status, label: PROJECT_STATUS[status].label }));

/** The chips above the Projects list: Ongoing, On Hold, Completed, Cancelled. */
export const PROJECT_QUICK_FILTERS: QuickFilter[] = (Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((status) => ({
  key: 'status', value: status, label: PROJECT_STATUS[status].label, dot: STATE_LOOK[PROJECT_STATUS[status].state].dot, text: STATE_LOOK[PROJECT_STATUS[status].state].text,
}));

/** Whether work can still be added to a project: a Completed or Cancelled one is finished. */
export const isProjectOpen = (project: { status: ProjectStatus }) => project.status !== 'completed' && project.status !== 'cancelled';
