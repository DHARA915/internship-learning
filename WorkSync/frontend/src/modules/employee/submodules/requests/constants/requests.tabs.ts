import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type RequestTab = 'shift-request' | 'shift-inbox' | 'work-type' | 'document';

export interface RequestTabConfig {
  value: RequestTab;
  /** Tab label (Horilla). */
  label: string;
  /** Panel title. */
  title: string;
  /** Line under the toolbar (Horilla). */
  description: string;
  /** Who sees the tab. */
  permission: string;
}

/** Horilla Employee → Requests, in Horilla's order. Work Type and Document Requests come next. */
export const REQUEST_TABS: RequestTabConfig[] = [
  { value: 'shift-request', label: 'Shift Requests', title: 'Shift Requests', description: 'Submit and manage your shift change requests for approval.', permission: P.shiftRequest.view },
  { value: 'shift-inbox', label: 'Shift Allocations', title: 'Shift Allocations', description: 'Requests from colleagues asking you to cover or take over their shifts.', permission: P.shiftRequest.view },
  { value: 'work-type', label: 'Work Type Requests', title: 'Work Type Requests', description: 'Submit and manage your work type change requests for approval.', permission: P.workTypeRequest.view },
  { value: 'document', label: 'Document Requests', title: 'Document Requests', description: 'Request documents from employees and review what they upload.', permission: P.documentRequest.view },
];

/** Any of the tabs opens the page. */
export const REQUESTS_PERMISSION = [...new Set(REQUEST_TABS.map((t) => t.permission))];
