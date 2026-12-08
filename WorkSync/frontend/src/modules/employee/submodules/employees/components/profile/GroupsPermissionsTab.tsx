import { Building2 } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import type { EmployeeDetail } from '../../types/employee.types';

/** Groups & Permissions (static until user groups / permissions exist): the company notice and the employee row. */
export function GroupsPermissionsTab({ detail }: { detail: EmployeeDetail }) {
  const { employee: employee, summary: summary } = detail;
  const meta = [summary.job_position, summary.job_role, summary.department].filter(Boolean).join(' | ');
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-primary">
        <Building2 className="size-3.5 shrink-0" />Showing group permissions for {summary.company ?? 'the company'}. Switch company to see permissions in another company.
      </p>
      <h2 className="text-[15px] font-semibold">Employee Permissions</h2>
      <div className="flex flex-wrap items-center gap-2 rounded-md bg-accent px-3 py-2.5 text-[13px]">
        <Avatar size="xs" src={employee.photo_url} alt={summary.full_name} />
        <span className="font-semibold text-primary">{summary.full_name}{employee.badge_id && ` (${employee.badge_id})`}</span>
        {meta && <span className="text-muted-foreground">{meta}</span>}
      </div>
      <p className="text-xs text-muted-foreground">No groups or extra permissions are assigned to this employee.</p>
    </div>
  );
}
