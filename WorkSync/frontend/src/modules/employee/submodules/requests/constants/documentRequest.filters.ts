import type { FilterSection } from '@/components/common/FilterDrawer';
import type { EmployeeLookups } from '@/modules/employee';
import { DOCUMENT_FORMATS, DOCUMENT_STATUS_ORDER, DOCUMENT_STATUS_STYLE } from './documentRequest.status';

const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((x) => ({ value: String(x.id), label: x.name }));

/** Document request filter: the document (status, format) and the employee's work info. */
export function documentRequestFilterSections(lookups: EmployeeLookups | undefined): FilterSection[] {
  return [
    {
      title: 'Document Request', fields: [
        { key: 'status', label: 'Status', type: 'select', options: DOCUMENT_STATUS_ORDER.map((s) => ({ value: s, label: DOCUMENT_STATUS_STYLE[s].label })) },
        { key: 'format', label: 'Format', type: 'select', options: DOCUMENT_FORMATS.map((f) => ({ value: f.value, label: f.label })) },
      ],
    },
    {
      title: 'Work Info', fields: [
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: opts(lookups?.jobPositions) },
      ],
    },
  ];
}
