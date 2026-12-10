import { CalendarDays } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import { workInfoSections } from '../../../shared/workInfoFilters';

/** "Filter Attendances" drawer: Name or Badge ID, Work Info, the day, confirmed or pending, and overtime. */
export function attendanceFilterSections(lookups: ScopedLookups | undefined, onePerson = false): FilterSection[] {
  const [search, workInfo] = workInfoSections(lookups) as [FilterSection, FilterSection];
  return [
    // Inside one employee's profile there is no one to search for or narrow down by department.
    ...(onePerson ? [] : [search, workInfo]),
    {
      title: 'Attendance', icon: <CalendarDays className="size-4" />, defaultOpen: true,
      fields: [
        { key: 'date_from', label: 'Attendance Date', type: 'dateRange', toKey: 'date_to' },
        { key: 'is_validated', label: 'Confirmed / Pending', type: 'select', options: [{ value: 'true', label: 'Confirmed' }, { value: 'false', label: 'Pending' }] },
        {
          key: 'flag', label: 'Day', type: 'select',
          options: [{ value: 'late', label: 'Late' }, { value: 'early_out', label: 'Early Out' }, { value: 'short', label: 'Short Hours' }, { value: 'overtime', label: 'Has Overtime' },
            { value: 'running', label: 'Still Working' }, { value: 'auto_closed', label: 'Closed Automatically' }],
        },
        { key: 'day_credit', label: 'Day Credit', type: 'select', options: [{ value: 'full', label: 'Full Day' }, { value: 'half', label: 'Half Day' }, { value: 'absent', label: 'Absent' }] },
        { key: 'ot_status', label: 'Overtime Request', type: 'select', options: [{ value: 'pending', label: 'Requested' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }] },
      ],
    },
  ];
}
