import { Briefcase } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { EMPLOYMENT_TYPE_OPTIONS } from './careers.options';

/** The Filter drawer of the public careers page. */
export const CAREER_FILTER_SECTIONS: FilterSection[] = [
  {
    title: 'Filters', icon: <Briefcase className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'employment_type', label: 'Employment Type', type: 'select', options: EMPLOYMENT_TYPE_OPTIONS },
      { key: 'location', label: 'Location', type: 'text', placeholder: 'e.g. Bengaluru' },
      { key: 'experience', label: 'Your Experience (years)', type: 'number', placeholder: 'e.g. 2' },
      { key: 'min_salary', label: 'Minimum Salary', type: 'number', placeholder: 'e.g. 600000' },
    ],
  },
];
