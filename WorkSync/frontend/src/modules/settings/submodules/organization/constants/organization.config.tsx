import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { Company, Department, JobPosition, JobRole, OrgRow, OrgType } from '../types/organization.types';

export interface OrgConfig {
  title: string;
  /** Singular, for "Create Department" / "Update Department". */
  noun: string;
  description: string;
  /** Table columns after the name column (table layout). */
  columns?: DataTableColumn<OrgRow>[];
  /** Grouped layout (Horilla job positions / roles): rows grouped under their parent. */
  groupBy?: (row: OrgRow) => { key: string; label: string };
}

export const ORG_CONFIG: Record<OrgType, OrgConfig> = {
  companies: {
    title: 'Companies', noun: 'Company', description: 'Companies and their addresses. One company is the headquarters.',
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
    columns: [{ key: 'manager_name', header: 'Manager', width: 220, text: (orgRow) => (orgRow as Department).manager_name }],
  },
  'job-positions': {
    title: 'Job Positions', noun: 'Job Position', description: 'Job positions in each department.',
    groupBy: (orgRow) => ({ key: String((orgRow as JobPosition).department_id), label: (orgRow as JobPosition).department_name }),
  },
  'job-roles': {
    title: 'Job Roles', noun: 'Job Role', description: 'Job roles under each job position.',
    groupBy: (orgRow) => ({ key: String((orgRow as JobRole).job_position_id), label: `${(orgRow as JobRole).job_position_name} · ${(orgRow as JobRole).department_name}` }),
  },
};
