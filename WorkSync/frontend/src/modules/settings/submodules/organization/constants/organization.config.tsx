import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { Company, Department, JobPosition, JobRole, OrgFormValues, OrgRow, OrgType } from '../types/organization.types';

/** Which dropdown list a select field uses. */
export type OptionSource = 'managers' | 'departments' | 'jobPositions';

export interface OrgField {
  name: string;
  label: string;
  type: 'text' | 'select' | 'checkbox';
  required?: boolean;
  maxLength?: number;
  options?: OptionSource;
  help?: string;
  /** Spans both columns of the form grid. */
  wide?: boolean;
}

export interface OrgConfig {
  title: string;
  /** Singular, for "Create Department" / "Update Department". */
  noun: string;
  description: string;
  fields: OrgField[];
  /** Table columns after the name column (table layout). */
  columns?: DataTableColumn<OrgRow>[];
  /** Grouped layout (Horilla job positions / roles): rows grouped under their parent. */
  groupBy?: (row: OrgRow) => { key: string; label: string };
  /** Parent field kept after "Save and add another", so several positions can be added to one department in a row. */
  keepOnAddAnother?: string;
}

const text = (value: string | null | undefined) => value ?? '';

export const ORG_CONFIG: Record<OrgType, OrgConfig> = {
  companies: {
    title: 'Companies', noun: 'Company', description: 'Companies and their addresses. One company is the headquarters.',
    fields: [
      { name: 'name', label: 'Company', type: 'text', required: true, maxLength: 100, wide: true },
      { name: 'address', label: 'Address', type: 'text', maxLength: 255, wide: true },
      { name: 'country', label: 'Country', type: 'text', maxLength: 100 },
      { name: 'state', label: 'State', type: 'text', maxLength: 100 },
      { name: 'city', label: 'City', type: 'text', maxLength: 100 },
      { name: 'zip', label: 'Zip', type: 'text', maxLength: 20 },
      { name: 'is_hq', label: 'Headquarters', type: 'checkbox', help: 'Only one company can be the headquarters; choosing this one moves it here.', wide: true },
    ],
    columns: [
      { key: 'is_hq', header: 'HQ', width: 80, text: (orgRow) => ((orgRow as Company).is_hq ? 'Yes' : 'No'),
        cell: (orgRow) => ((orgRow as Company).is_hq ? <Badge tone="success">Yes</Badge> : <span className="text-muted-foreground">No</span>) },
      { key: 'address', header: 'Address', width: 200, text: (orgRow) => (orgRow as Company).address },
      { key: 'country', header: 'Country', width: 120, text: (orgRow) => (orgRow as Company).country },
      { key: 'state', header: 'State', width: 120, text: (orgRow) => (orgRow as Company).state },
      { key: 'city', header: 'City', width: 120, text: (orgRow) => (orgRow as Company).city },
      { key: 'zip', header: 'Zip', width: 90, text: (orgRow) => (orgRow as Company).zip },
    ],
  },
  departments: {
    title: 'Departments', noun: 'Department', description: 'Departments of the company and who manages each one.',
    fields: [
      { name: 'name', label: 'Department', type: 'text', required: true, maxLength: 100 },
      { name: 'manager_id', label: 'Manager', type: 'select', options: 'managers', help: 'The employee who heads this department (optional).' },
    ],
    columns: [{ key: 'manager_name', header: 'Manager', width: 220, text: (orgRow) => (orgRow as Department).manager_name }],
  },
  'job-positions': {
    title: 'Job Positions', noun: 'Job Position', description: 'Job positions in each department.',
    fields: [
      { name: 'name', label: 'Job Position', type: 'text', required: true, maxLength: 100 },
      { name: 'department_id', label: 'Department', type: 'select', options: 'departments', required: true },
    ],
    groupBy: (orgRow) => ({ key: String((orgRow as JobPosition).department_id), label: (orgRow as JobPosition).department_name }),
    keepOnAddAnother: 'department_id',
  },
  'job-roles': {
    title: 'Job Roles', noun: 'Job Role', description: 'Job roles under each job position.',
    fields: [
      { name: 'name', label: 'Job Role', type: 'text', required: true, maxLength: 100 },
      { name: 'job_position_id', label: 'Job Position', type: 'select', options: 'jobPositions', required: true },
    ],
    groupBy: (orgRow) => ({ key: String((orgRow as JobRole).job_position_id), label: `${(orgRow as JobRole).job_position_name} · ${(orgRow as JobRole).department_name}` }),
    keepOnAddAnother: 'job_position_id',
  },
};

/** Empty form, or the row's values for editing. */
export function toFormValues(type: OrgType, row?: OrgRow): OrgFormValues {
  const out: OrgFormValues = {};
  for (const orgField of ORG_CONFIG[type].fields) {
    const value = row?.[orgField.name as keyof OrgRow] as unknown;
    out[orgField.name] = orgField.type === 'checkbox' ? Boolean(value) : value === null || value === undefined ? '' : String(value);
  }
  return out;
}

/** Form values → API body (ids as numbers, empty → null). */
export function toBody(type: OrgType, values: OrgFormValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const orgField of ORG_CONFIG[type].fields) {
    const value = values[orgField.name];
    if (orgField.type === 'checkbox') out[orgField.name] = Boolean(value);
    else if (orgField.type === 'select') out[orgField.name] = value ? Number(value) : null;
    else out[orgField.name] = text(String(value ?? '')).trim() || (orgField.required ? '' : null);
  }
  return out;
}
