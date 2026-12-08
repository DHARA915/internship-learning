import type { FilterSection } from '@/components/common/FilterDrawer';
import type { EmployeeLookups } from '@/modules/employee';
import { shiftRequestFilterSections } from './shiftRequest.filters';
import { DOCUMENT_STATUS_STYLE } from './documentRequest.status';

/** Horilla document request filter: Name or Badge ID, Work Info (as for shift requests) and Document Request (Status, Document Request). */
export function documentRequestFilterSections(lookups: EmployeeLookups | undefined, requests: { id: number; title: string }[]): FilterSection[] {
  const [nameOrBadge, workInfo] = shiftRequestFilterSections(lookups);
  return [
    nameOrBadge!, workInfo!,
    {
      title: 'Document Request', defaultOpen: true, fields: [
        {
          key: 'status', label: 'Status', type: 'select', half: true, options: [
            { value: 'requested', label: 'Requested' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' },
            // Refine "Requested"; the status legend sets these too.
            { value: 'submitted', label: DOCUMENT_STATUS_STYLE.submitted.label }, { value: 'none', label: DOCUMENT_STATUS_STYLE.none.label },
          ],
        },
        { key: 'request_ids', label: 'Document Request', type: 'multiselect', half: true, options: requests.map((request) => ({ value: String(request.id), label: request.title })) },
      ],
    },
  ];
}
