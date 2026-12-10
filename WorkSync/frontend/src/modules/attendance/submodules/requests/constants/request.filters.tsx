import { ClipboardList } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import { workInfoSections } from '../../../shared/workInfoFilters';
import type { RequestTab } from '../types/request.types';

/** "Filter Attendance Requests" drawer: Name or Badge ID, Work Info, the request's status and day. */
export function requestFilterSections(lookups: ScopedLookups | undefined, tab: RequestTab = 'attendance', onePerson = false): FilterSection[] {
  const [search, workInfo] = workInfoSections(lookups) as [FilterSection, FilterSection];
  return [
    ...(onePerson ? [] : [search, workInfo]),
    {
      title: 'Request', icon: <ClipboardList className="size-4" />, defaultOpen: true,
      fields: [
        // Only the Attendance Requests tab has two types to tell apart.
        ...(tab === 'attendance' ? [{ key: 'kind', label: 'Type', type: 'select' as const, options: [{ value: 'attendance', label: 'Time change' }, { value: 'confirmation', label: 'Confirm day' }] }] : []),
        { key: 'status', label: 'Status', type: 'select', options: [{ value: 'requested', label: 'Requested' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }] },
        { key: 'date_from', label: 'Attendance Date', type: 'dateRange', toKey: 'date_to' },
      ],
    },
  ];
}
