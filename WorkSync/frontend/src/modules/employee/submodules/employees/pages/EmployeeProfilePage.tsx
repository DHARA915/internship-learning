import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { ArrowLeft, Building2, Mail, Phone, SquarePen, Trash2, Briefcase } from 'lucide-react';
import { formatDate } from '@/utils/date';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useEmployee, useEmployeeLookups, useEmployeeMutations } from '@/hooks/queries/employee/useEmployees';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { PageLoader } from '@/components/common/PageLoader';
import { paths } from '@/routes/paths';

/** /employee/employee-view/:id — read-only profile. */
export default function EmployeeProfilePage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data, isPending, isError, error } = useEmployee(id);
  const { data: lookups } = useEmployeeLookups();
  const { remove } = useEmployeeMutations();
  const [confirm, setConfirm] = useState(false);
  useDocumentTitle(data?.summary.full_name ?? 'Employee');

  if (isPending) return <PageLoader inline />;
  if (isError) return <p className="p-10 text-center text-destructive">{(error as Error).message}</p>;
  const { employee: e, work: w, bank: b, summary: s } = data;
  const tags = (lookups?.tags ?? []).filter((t) => data.tag_ids.includes(t.id)).map((t) => t.name).join(', ');

  const sections: [string, [string, string | number | null | undefined][]][] = [
    ['Personal Information', [['Badge ID', e.badge_id], ['First Name', e.first_name], ['Last Name', e.last_name], ['Email', e.email], ['Phone', e.phone],
      ['Gender', e.gender], ['Date of Birth', formatDate(e.dob)], ['Qualification', e.qualification], ['Experience', e.experience],
      ['Marital Status', e.marital_status], ['Children', e.children], ['Address', e.address], ['Country', e.country], ['State', e.state], ['City', e.city], ['Zip', e.zip]]],
    ['Emergency Contact', [['Contact', e.emergency_contact], ['Name', e.emergency_contact_name], ['Relation', e.emergency_contact_relation]]],
    ['Work Information', [['Department', s.department], ['Job Position', s.job_position], ['Job Role', s.job_role], ['Work Type', s.work_type],
      ['Employee Type', s.employee_type], ['Shift', s.shift], ['Company', s.company], ['Reporting Manager', s.reporting_manager], ['Work Location', w?.location],
      ['Work Email', w?.email], ['Work Phone', w?.mobile], ['Joining Date', formatDate(w?.date_joining)], ['Contract End Date', formatDate(w?.contract_end_date)], ['Tags', tags]]],
    ['Bank Information', [['Bank Name', b?.bank_name], ['Account Number', b?.account_number], ['Branch', b?.branch], ['Bank Code #1', b?.bank_code_1],
      ['Bank Code #2', b?.bank_code_2], ['Address', b?.address], ['Country', b?.country], ['State', b?.state], ['City', b?.city]]],
  ];

  return (
    <div className="mx-auto max-w-[1184px] space-y-5">
      <Link to={paths.employee.list()} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"><ArrowLeft className="size-3.5" /> Back to Employees</Link>
      <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-card px-6 py-5 shadow-card">
        <Avatar size="xl" src={e.photo_url} status={e.is_active ? 'online' : 'offline'} alt={s.full_name} />
        <div className="flex min-w-[240px] flex-1 flex-col items-start gap-2">
          <h1 className="text-xl font-semibold">{s.full_name}{e.badge_id && <span className="ml-1 text-base font-normal text-muted-foreground">({e.badge_id})</span>}</h1>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-text-meta">
            {s.job_position && <span className="inline-flex items-center gap-1.5"><Briefcase className="size-3.5" />{s.job_position}</span>}
            {s.department && <span className="inline-flex items-center gap-1.5"><Building2 className="size-3.5" />{s.department}</span>}
            {s.email && <span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" />{s.email}</span>}
            {s.phone && <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" />{s.phone}</span>}
          </div>
          <Badge tone={e.is_active ? 'success' : 'danger'}>{e.is_active ? 'Active' : 'Archived'}</Badge>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate(paths.employee.edit(id))}><SquarePen className="size-4" /> Edit</Button>
          <Button variant="destructive" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Delete</Button>
        </div>
      </div>
      <div className="space-y-5 rounded-2xl bg-card px-6 py-5 shadow-card">
        {sections.map(([title, rows]) => (
          <section key={title} className="rounded-md border border-border">
            <h3 className="rounded-t-md bg-muted p-3 text-base font-semibold text-text-body">{title}</h3>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 p-3 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map(([label, value]) => (
                <div key={label}><dt className="mb-1 text-xs font-medium text-muted-foreground">{label}</dt><dd className="text-base break-words">{value === null || value === undefined || value === '' ? <span className="text-muted-foreground">None</span> : value}</dd></div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} busy={remove.isPending} confirmLabel="Delete"
        message={`Do you want to delete "${s.full_name}"? This cannot be undone.`}
        onConfirm={() => remove.mutate([id], {
          onSuccess: () => { toast.success('Employee deleted successfully.'); navigate(paths.employee.list(), { replace: true }); },
          onError: (err) => { toast.error((err as Error).message); setConfirm(false); },
        })} />
    </div>
  );
}
