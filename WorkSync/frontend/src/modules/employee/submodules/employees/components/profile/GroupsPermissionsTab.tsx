import { Building2 } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import type { EmployeeDetail } from '../../types/employee.types';

/** Groups & Permissions (static until user groups / permissions exist): the company notice and the employee row. */
export function GroupsPermissionsTab({ detail }: { detail: EmployeeDetail }) {
  const { employee: e, summary: s } = detail;
  const meta = [s.job_position, s.job_role, s.department].filter(Boolean).join(' | ');
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-primary">
        <Building2 className="size-3.5 shrink-0" />Showing group permissions for {s.company ?? 'the company'}. Switch company to see permissions in another company.
      </p>
      <h2 className="text-[15px] font-semibold">Employee Permissions</h2>
      <div className="flex flex-wrap items-center gap-2 rounded-md bg-accent px-3 py-2.5 text-[13px]">
        <Avatar size="xs" src={e.photo_url} alt={s.full_name} />
        <span className="font-semibold text-primary">{s.full_name}{e.badge_id && ` (${e.badge_id})`}</span>
        {meta && <span className="text-muted-foreground">{meta}</span>}
      </div>
      <p className="text-xs text-muted-foreground">No groups or extra permissions are assigned to this employee.</p>
    </div>
  );
}
