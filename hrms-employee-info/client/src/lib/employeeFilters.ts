import { FILTER_FIELDS, NO_VALUE_OPS, OPERATOR_LABELS } from './fields';
import type { FilterCriterion, Lookups } from './types';

/** Values held by the filter drawer. Empty string = not filtering on that field. */
export interface FilterState {
  email: string;
  department_id: string;
  designation_id: string;
  location_id: string;
  reporting_manager_id: string;
  role: string;
  employment_type: string;
  source_of_hire: string;
  gender: string;
  marital_status: string;
  status: 'any' | 'active' | 'inactive';
  joined_from: string;
  joined_to: string;
  dob_from: string;
  dob_to: string;
  /** free-form rules from the "Advanced" section */
  advanced: FilterCriterion[];
}

export const EMPTY_FILTERS: FilterState = {
  email: '', department_id: '', designation_id: '', location_id: '', reporting_manager_id: '', role: '',
  employment_type: '', source_of_hire: '', gender: '', marital_status: '', status: 'any',
  joined_from: '', joined_to: '', dob_from: '', dob_to: '', advanced: [],
};

type SelectKey = 'department_id' | 'designation_id' | 'location_id' | 'reporting_manager_id' |
  'role' | 'employment_type' | 'source_of_hire' | 'gender' | 'marital_status';

const LOOKUP_KEYS: SelectKey[] = ['department_id', 'designation_id', 'location_id', 'reporting_manager_id'];
const PICK_KEYS: SelectKey[] = ['role', 'employment_type', 'source_of_hire', 'gender', 'marital_status'];

const MIN_DATE = '1900-01-01';
const MAX_DATE = '9999-12-31';

/** One applied filter as shown in the chip row, with how to remove it. */
export interface AppliedFilter { id: string; label: string; criteria: FilterCriterion[]; clear: (s: FilterState) => FilterState }

const fieldLabel = (field: string) => FILTER_FIELDS.find((f) => f.field === field)?.label ?? field;

/** Translates the drawer state into server filter criteria, grouped per chip. */
export function toApplied(s: FilterState, lookups: Lookups): AppliedFilter[] {
  const out: AppliedFilter[] = [];
  if (s.email.trim()) {
    out.push({ id: 'email', label: `Email: ${s.email.trim()}`, criteria: [{ field: 'email', op: 'contains', value: s.email.trim() }],
      clear: (x) => ({ ...x, email: '' }) });
  }
  for (const k of LOOKUP_KEYS) {
    if (!s[k]) continue;
    const src = k === 'reporting_manager_id' ? 'employees' : (k.replace('_id', 's') as keyof Lookups);
    const name = lookups[src].find((o) => String(o.id) === s[k])?.name ?? s[k];
    out.push({ id: k, label: `${fieldLabel(k)}: ${name}`, criteria: [{ field: k, op: 'is', value: [Number(s[k])] }],
      clear: (x) => ({ ...x, [k]: '' }) });
  }
  for (const k of PICK_KEYS) {
    if (!s[k]) continue;
    out.push({ id: k, label: `${fieldLabel(k)}: ${s[k]}`, criteria: [{ field: k, op: 'is', value: [s[k]] }],
      clear: (x) => ({ ...x, [k]: '' }) });
  }
  if (s.status !== 'any') {
    out.push({
      id: 'status', label: s.status === 'active' ? 'Active: Yes' : 'Active: No',
      criteria: [{ field: 'employee_status', op: s.status === 'active' ? 'is' : 'isnt', value: ['Active'] }],
      clear: (x) => ({ ...x, status: 'any' }),
    });
  }
  const range = (from: string, to: string, field: string, label: string, clear: (x: FilterState) => FilterState) => {
    if (!from && !to) return;
    const text = from && to ? `${from} – ${to}` : from ? `from ${from}` : `until ${to}`;
    out.push({ id: field, label: `${label}: ${text}`, criteria: [{ field, op: 'between', value: [from || MIN_DATE, to || MAX_DATE] }], clear });
  };
  range(s.joined_from, s.joined_to, 'date_of_joining', 'Joined', (x) => ({ ...x, joined_from: '', joined_to: '' }));
  range(s.dob_from, s.dob_to, 'date_of_birth', 'Date of Birth', (x) => ({ ...x, dob_from: '', dob_to: '' }));
  s.advanced.forEach((c, i) => {
    let val = '';
    if (!NO_VALUE_OPS.includes(c.op) && c.value !== undefined) val = Array.isArray(c.value) ? c.value.join(', ') : String(c.value);
    out.push({
      id: `adv-${i}`, label: `${fieldLabel(c.field)} ${OPERATOR_LABELS[c.op] ?? c.op}${val ? ` ${val}` : ''}`, criteria: [c],
      clear: (x) => ({ ...x, advanced: x.advanced.filter((_, j) => j !== i) }),
    });
  });
  return out;
}

export const countActive = (s: FilterState) => toApplied(s, { departments: [], designations: [], locations: [], employees: [] }).length;
