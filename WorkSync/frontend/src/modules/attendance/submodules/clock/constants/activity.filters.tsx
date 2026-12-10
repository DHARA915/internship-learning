import { CalendarDays } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import { workInfoSections } from '../../../shared/workInfoFilters';

/**
 * "Filter Check-in / Check-out Log" drawer (Horilla): Name or Badge ID, Work Info (the same ones every Attendance list has), Attendance dates.
 * Inside one employee's profile there is nobody to search for or narrow down by, so only the dates remain.
 */
export function activityFilterSections(employeeLookups: ScopedLookups | undefined, onePerson = false): FilterSection[] {
  return [
    ...(onePerson ? [] : workInfoSections(employeeLookups)),
    {
      title: 'Check-in / Check-out Log', icon: <CalendarDays className="size-4" />, defaultOpen: true,
      fields: [{ key: 'date_from', label: 'Attendance Date', type: 'dateRange', toKey: 'date_to' }],
    },
  ];
}
