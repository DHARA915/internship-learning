import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Lock } from 'lucide-react';
import { formatDate } from '@/utils/date';
import { paths } from '@/routes/paths';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useCurrentContract } from '@/hooks/queries/payroll/useContracts';
import { Avatar } from '@/components/ui/avatar';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import type { EmployeeDetail } from '../../types/employee.types';
import { ColorTag } from '@/components/common/ColorTag';

/** Tag colour when none is set (Horilla blue). */
const DEFAULT_TAG_COLOR = '#2f6fed';

type Value = ReactNode | string | number | null | undefined;
const empty = (v: Value) => v === null || v === undefined || v === '';

function Row({ label, value }: { label: string; value: Value }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-[13px] font-medium text-foreground/80">{label}</dt>
      <dd className="min-w-0 text-right text-[13px] break-words">{empty(value) ? <i className="text-muted-foreground">Not set</i> : value}</dd>
    </div>
  );
}

/** Rounded "value ↗" chip; links when `to` is given. */
function Chip({ children, to }: { children: ReactNode; to?: string }) {
  const cls = 'inline-flex max-w-full items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[13px]';
  if (!to) return <span className={cls}>{children}</span>;
  return <Link to={to} className={`${cls} hover:border-primary-line hover:text-primary`}>{children}<ArrowUpRight className="size-3.5 shrink-0 text-primary" /></Link>;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-lg border border-border">
      <h2 className="bg-muted px-4 py-3 text-[15px] font-semibold">{title}</h2>
      <div className="px-4 py-2">{children}</div>
    </section>
  );
}

/** Shown in place of a field group the viewer isn't allowed to see. */
const Restricted = () => (
  <p className="flex items-center gap-2 py-6 text-[13px] text-muted-foreground"><Lock className="size-3.5" />Restricted. You don't have access to this information.</p>
);

const Group = ({ title, children }: { title?: string; children: ReactNode }) => (
  <dl className="border-b border-border py-1 last:border-b-0">
    {title && <p className="pt-2 text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">{title}</p>}
    {children}
  </dl>
);

/** About: Personal · Work · Bank information in three columns (Horilla layout). */
export function AboutTab({ detail }: { detail: EmployeeDetail }) {
  const { employee: e, work: w, bank: b, summary: s } = detail;
  const { data: lookups } = useEmployeeLookups();
  const { reaches, isSelf } = usePermission();
  // Salary comes from the contract; only ask for it when the viewer may see this employee's contract.
  const { data: contract } = useCurrentContract(reaches(PERMISSIONS.contract.view, e.id) ? e.id : undefined);
  const editContract = reaches(PERMISSIONS.contract.edit, e.id) && !isSelf(e.id);
  const tags = (lookups?.tags ?? []).filter((value) => detail.tag_ids.includes(value.id));
  const chip = (v: string | null | undefined) => (v ? <Chip>{v}</Chip> : null);
  const hidden = (g: 'personal' | 'sensitive') => detail.restricted?.includes(g);

  return (
    // One scroll area for all three cards at every width (Horilla); the page itself stays put.
    <div tabIndex={0} aria-label="About details"
      className="-mr-2 overflow-y-auto pr-2 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-primary/30 max-h-[max(360px,calc(100dvh-460px))]">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Card title="Personal Information">
          {hidden('personal') ? <Restricted /> : <>
          <Group title="Basic">
            <Row label="Date of birth" value={formatDate(e.dob)} /><Row label="Gender" value={e.gender} />
            <Row label="Qualification" value={e.qualification} /><Row label="Experience" value={e.experience} />
            <Row label="Marital status" value={e.marital_status} /><Row label="Children" value={e.children} />
          </Group>
          <Group title="Address">
            <Row label="Address" value={e.address} /><Row label="City" value={e.city} /><Row label="State" value={e.state} />
            <Row label="Country" value={e.country} /><Row label="Zip" value={e.zip} />
          </Group>
          <Group title="Emergency contact">
            <Row label="Contact number" value={e.emergency_contact} /><Row label="Contact name" value={e.emergency_contact_name} />
            <Row label="Relation" value={e.emergency_contact_relation} />
          </Group>
          </>}
        </Card>

        <Card title="Work Information">
          <Group>
            <Row label="Department" value={chip(s.department)} />
            <Row label="Job Position" value={chip(s.job_position)} />
            <Row label="Job Role" value={chip(s.job_role)} />
            <Row label="Shift Information" value={chip(s.shift)} />
            <Row label="Work Type" value={chip(s.work_type)} />
            <Row label="Employee Type" value={chip(s.employee_type)} />
            <Row label="Reporting Manager" value={w?.reporting_manager_id && s.reporting_manager
              ? <Chip to={reaches(PERMISSIONS.employee.view, w.reporting_manager_id) ? paths.employee.view(w.reporting_manager_id) : undefined}><Avatar size="xs" />{s.reporting_manager}</Chip> : null} />
            <Row label="Salary" value={contract
              ? <Chip to={editContract ? paths.payroll.updateContract(contract.id) : undefined}><span className="text-muted-foreground">Basic</span> {contract.wage}</Chip> : null} />
            <Row label="Company" value={chip(s.company)} />
            <Row label="Work Location" value={w?.location} />
            <Row label="Work Email" value={w?.email} />
            <Row label="Work Phone" value={w?.mobile} />
            <Row label="Joining Date" value={formatDate(w?.date_joining)} />
            <Row label="End Date" value={formatDate(w?.contract_end_date)} />
            <Row label="Tags" value={tags.length ? (
              <span className="flex flex-wrap justify-end gap-1">{tags.map((tag) => <ColorTag key={tag.id} name={tag.name} color={tag.color ?? DEFAULT_TAG_COLOR} />)}</span>
            ) : null} />
          </Group>
        </Card>

        <Card title="Bank Information">
          {hidden('sensitive') ? <Restricted /> : <Group>
            <Row label="Bank Name" value={b?.bank_name} /><Row label="Account Number" value={b?.account_number} />
            <Row label="Branch" value={b?.branch} /><Row label="Bank Address" value={b?.address} />
            <Row label="Bank Code #1" value={b?.bank_code_1} /><Row label="Bank Code #2" value={b?.bank_code_2} />
            <Row label="Country" value={b?.country} /><Row label="State" value={b?.state} /><Row label="City" value={b?.city} />
          </Group>}
        </Card>
      </div>
    </div>
  );
}
