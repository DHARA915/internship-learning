import { ClipboardList } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import { workInfoSections } from '../../../shared/workInfoFilters';

/** "Filter Attendance Requests" drawer: Name or Badge ID, Work Info, the request's type, status and day. */
export function requestFilterSections(lookups: ScopedLookups | undefined): FilterSection[] {
  const [search, workInfo] = workInfoSections(lookups) as [FilterSection, FilterSection];
  return [
    search, workInfo,
    {
      title: 'Request', icon: <ClipboardList className="size-4" />, defaultOpen: true,
      fields: [
        { key: 'kind', label: 'Type', type: 'select', options: [{ value: 'attendance', label: 'Attendance' }, { value: 'overtime', label: 'Overtime' }] },
        { key: 'status', label: 'Status', type: 'select', options: [{ value: 'requested', label: 'Requested' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }] },
        { key: 'date_from', label: 'Attendance Date', type: 'dateRange', toKey: 'date_to' },
      ],
    },
  ];
}
