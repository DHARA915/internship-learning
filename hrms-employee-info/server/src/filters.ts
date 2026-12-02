// Translates list-view filter criteria into parameterised SQL.
// Every field and operator is whitelisted here; nothing from the client is interpolated.

export type FilterType = 'text' | 'picklist' | 'lookup' | 'date';

export interface FilterCriterion {
  field: string;
  op: string;
  value?: unknown;
}

interface FieldDef { col: string; type: FilterType }

export const FILTER_FIELDS: Record<string, FieldDef> = {
  employee_id:          { col: 'e.employee_id', type: 'text' },
  first_name:           { col: 'e.first_name', type: 'text' },
  last_name:            { col: 'e.last_name', type: 'text' },
  nick_name:            { col: 'e.nick_name', type: 'text' },
  email:                { col: 'e.email', type: 'text' },
  department_id:        { col: 'e.department_id', type: 'lookup' },
  designation_id:       { col: 'e.designation_id', type: 'lookup' },
  location_id:          { col: 'e.location_id', type: 'lookup' },
  reporting_manager_id: { col: 'e.reporting_manager_id', type: 'lookup' },
  role:                 { col: 'e.role', type: 'picklist' },
  employment_type:      { col: 'e.employment_type', type: 'picklist' },
  employee_status:      { col: 'e.employee_status', type: 'picklist' },
  source_of_hire:       { col: 'e.source_of_hire', type: 'picklist' },
  gender:               { col: 'e.gender', type: 'picklist' },
  marital_status:       { col: 'e.marital_status', type: 'picklist' },
  date_of_joining:      { col: 'e.date_of_joining', type: 'date' },
  date_of_birth:        { col: 'e.date_of_birth', type: 'date' },
  date_of_exit:         { col: 'e.date_of_exit', type: 'date' },
  added_time:           { col: 'e.added_time::date', type: 'date' },
  modified_time:        { col: 'e.modified_time::date', type: 'date' },
  work_phone:           { col: 'e.work_phone', type: 'text' },
  personal_mobile:      { col: 'e.personal_mobile', type: 'text' },
  personal_email:       { col: 'e.personal_email', type: 'text' },
  seating_location:     { col: 'e.seating_location', type: 'text' },
  tags:                 { col: 'e.tags', type: 'text' },
  added_by:             { col: 'e.added_by', type: 'text' },
  modified_by:          { col: 'e.modified_by', type: 'text' },
};

export const OPERATORS: Record<FilterType, string[]> = {
  text: ['is', 'isnt', 'contains', 'not_contains', 'starts_with', 'ends_with', 'is_empty', 'is_not_empty'],
  picklist: ['is', 'isnt', 'is_empty', 'is_not_empty'],
  lookup: ['is', 'isnt', 'is_empty', 'is_not_empty'],
  date: ['on', 'before', 'after', 'between', 'today', 'this_week', 'this_month', 'this_year', 'is_empty', 'is_not_empty'],
};

export const escapeLike = (s: string): string => s.replace(/[\\%_]/g, (m) => '\\' + m);

export class FilterError extends Error {}

const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/**
 * @param filters  criteria from the client
 * @param params   shared positional parameter array (mutated)
 * @returns SQL conditions to AND together
 */
export function buildFilterConditions(filters: unknown, params: unknown[]): string[] {
  if (!Array.isArray(filters)) throw new FilterError('filters must be an array');
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  const conds: string[] = [];

  for (const raw of filters as FilterCriterion[]) {
    const def = FILTER_FIELDS[raw?.field];
    if (!def) throw new FilterError(`Unknown filter field: ${raw?.field}`);
    if (!OPERATORS[def.type].includes(raw.op)) throw new FilterError(`Operator ${raw.op} not allowed for ${raw.field}`);
    const c = def.col;
    const v = raw.value;

    if (raw.op === 'is_empty') {
      conds.push(def.type === 'text' ? `(${c} IS NULL OR ${c} = '')` : `${c} IS NULL`);
      continue;
    }
    if (raw.op === 'is_not_empty') {
      conds.push(def.type === 'text' ? `(${c} IS NOT NULL AND ${c} <> '')` : `${c} IS NOT NULL`);
      continue;
    }

    switch (def.type) {
      case 'text': {
        if (v === undefined || v === null || String(v).trim() === '') throw new FilterError(`Value required for ${raw.field}`);
        const s = String(v).trim();
        if (raw.op === 'is') conds.push(`lower(${c}) = lower(${p(s)})`);
        else if (raw.op === 'isnt') conds.push(`(${c} IS NULL OR lower(${c}) <> lower(${p(s)}))`);
        else if (raw.op === 'contains') conds.push(`${c} ILIKE ${p(`%${escapeLike(s)}%`)}`);
        else if (raw.op === 'not_contains') conds.push(`(${c} IS NULL OR ${c} NOT ILIKE ${p(`%${escapeLike(s)}%`)})`);
        else if (raw.op === 'starts_with') conds.push(`${c} ILIKE ${p(`${escapeLike(s)}%`)}`);
        else if (raw.op === 'ends_with') conds.push(`${c} ILIKE ${p(`%${escapeLike(s)}`)}`);
        break;
      }
      case 'picklist':
      case 'lookup': {
        const arr = (Array.isArray(v) ? v : [v]).filter((x) => x !== '' && x !== null && x !== undefined);
        if (!arr.length) throw new FilterError(`Select at least one value for ${raw.field}`);
        let ph: string;
        if (def.type === 'lookup') {
          const ids = arr.map(Number);
          if (ids.some((n) => !Number.isInteger(n))) throw new FilterError(`Invalid value for ${raw.field}`);
          ph = `${p(ids)}::int[]`;
        } else {
          ph = `${p(arr.map(String))}::text[]`;
        }
        conds.push(raw.op === 'is' ? `${c} = ANY(${ph})` : `(${c} IS NULL OR NOT (${c} = ANY(${ph})))`);
        break;
      }
      case 'date': {
        if (raw.op === 'today') conds.push(`${c} = current_date`);
        else if (raw.op === 'this_week') conds.push(`date_trunc('week', ${c}) = date_trunc('week', current_date)`);
        else if (raw.op === 'this_month') conds.push(`date_trunc('month', ${c}) = date_trunc('month', current_date)`);
        else if (raw.op === 'this_year') conds.push(`date_trunc('year', ${c}) = date_trunc('year', current_date)`);
        else if (raw.op === 'between') {
          const [a, b] = Array.isArray(v) ? v : [];
          if (!isDate(a) || !isDate(b)) throw new FilterError(`Two valid dates required for ${raw.field}`);
          conds.push(`${c} BETWEEN ${p(a)}::date AND ${p(b)}::date`);
        } else {
          if (!isDate(v)) throw new FilterError(`A valid date is required for ${raw.field}`);
          const op = ({ on: '=', before: '<', after: '>' } as Record<string, string>)[raw.op];
          conds.push(`${c} ${op} ${p(v)}::date`);
        }
        break;
      }
    }
  }
  return conds;
}

// Pre-defined list views (the "All Employees ▾" dropdown).
export const VIEWS: Record<string, { label: string; cond: string | null }> = {
  all:        { label: 'All Employees', cond: null },
  active:     { label: 'Active Employees', cond: `e.employee_status = 'Active'` },
  inactive:   { label: 'Inactive Employees', cond: `e.employee_status <> 'Active'` },
  new_hires:  { label: 'New Hires (last 30 days)', cond: `e.date_of_joining >= current_date - 30` },
  no_manager: { label: 'Employees without Reporting Manager', cond: `e.reporting_manager_id IS NULL` },
};
