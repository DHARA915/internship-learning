import { describeFilters } from '@/components/common/FilterDrawer/describeFilters';
import type { FilterSection } from '@/components/common/FilterDrawer/types';

const sections: FilterSection[] = [
  { fields: [{ key: 'search', label: 'Name', type: 'text' }] },
  {
    title: 'Work',
    fields: [
      { key: 'dept', label: 'Department', type: 'select', options: [{ value: '1', label: 'Engineering' }] },
      { key: 'active', label: 'Active?', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'true', label: 'Yes' }] },
      { key: 'from', toKey: 'to', label: 'Joined', type: 'dateRange' },
    ],
  },
];

describe('describeFilters', () => {
  it('builds chips with option labels and skips empty values', () => {
    expect(describeFilters(sections, { search: 'emily', dept: '1', active: 'true', from: '2024-01-01', to: undefined })).toEqual([
      { key: 'search', label: 'Name', value: 'emily' },
      { key: 'dept', label: 'Department', value: 'Engineering' },
      { key: 'active', label: 'Active?', value: 'Yes' },
      { key: 'from', label: 'Joined from', value: '2024-01-01' },
    ]);
  });
  it('returns nothing when no filters are set', () => {
    expect(describeFilters(sections, {})).toEqual([]);
  });

  it('shows multi-select labels and number fields', () => {
    const sections = [{ fields: [
      { key: 'contract_status', label: 'Status', type: 'multiselect' as const, options: [{ value: 'draft', label: 'Draft' }, { value: 'active', label: 'Active' }] },
      { key: 'wage_min', label: 'Contract Wage At Least', type: 'number' as const },
    ] }];
    expect(describeFilters(sections, { contract_status: 'draft,active', wage_min: '5000' })).toEqual([
      { key: 'contract_status', label: 'Status', value: 'Draft, Active' },
      { key: 'wage_min', label: 'Contract Wage At Least', value: '5000' },
    ]);
  });
});

