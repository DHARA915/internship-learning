import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Lock } from 'lucide-react';
import { formatDate } from '@/utils/date';
import { paths } from '@/routes/paths';
import { ContractFormDialog, isContractEnded } from '@/modules/payroll';
import { Button } from '@/components/ui/button';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useCurrentContract } from '@/hooks/queries/payroll/useContracts';
import { Avatar } from '@/components/ui/avatar';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import type { EmployeeDetail } from '../../types/employee.types';
import { Badge } from '@/components/ui/badge';

/** Tag colour when none is set (Horilla blue). */
const DEFAULT_TAG_COLOR = '#2f6fed';

type Value = ReactNode | string | number | null | undefined;
const empty = (value: Value) => value === null || value === undefined || value === '';

function Row({ label, value }: { label: string; value: Value }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-[13px] font-medium text-foreground/80">{label}</dt>
      <dd className="min-w-0 text-right text-[13px] break-words">{empty(value) ? <i className="text-muted-foreground">Not set</i> : value}</dd>
    </div>
  );
}

/** Rounded "value ↗" chip; links when `to` is given, runs `onOpen` (opens a window) when that is given. */
function Chip({ children, to: until, onOpen }: { children: ReactNode; to?: string; onOpen?: () => void }) {
  const cls = 'inline-flex max-w-full items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[13px]';
  if (onOpen) return <Button variant="bare" type="button" className={`${cls} h-auto hover:border-primary-line hover:text-primary`} onClick={onOpen}>{children}<ArrowUpRight className="size-3.5 shrink-0 text-primary" /></Button>;
  if (!until) return <span className={cls}>{children}</span>;
  return <Link to={until} className={`${cls} hover:border-primary-line hover:text-primary`}>{children}<ArrowUpRight className="size-3.5 shrink-0 text-primary" /></Link>;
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
  const { employee: employee, work: work, bank: bank, summary: summary } = detail;
  const { data: lookups } = useEmployeeLookups();
  const { reaches, isSelf } = usePermission();
  // Salary comes from the contract; only ask for it when the viewer may see this employee's contract.
  const { data: contract } = useCurrentContract(reaches(PERMISSIONS.contract.view, employee.id) ? employee.id : undefined);
  const editContract = reaches(PERMISSIONS.contract.edit, employee.id) && !isSelf(employee.id);
  const createContract = reaches(PERMISSIONS.contract.create, employee.id) && !isSelf(employee.id);
  // The same Create / Edit window as Payroll → Contracts, so a contract is edited one way wherever it is opened from.
  const [contractWindow, setContractWindow] = useState<number | 'new' | null>(null);
  const tags = (lookups?.tags ?? []).filter((value) => detail.tag_ids.includes(value.id));
  const chip = (value: string | null | undefined) => (value ? <Chip>{value}</Chip> : null);
  const hidden = (fieldGroup: 'personal' | 'sensitive') => detail.restricted?.includes(fieldGroup);

  return (
    // One scroll area for all three cards at every width (Horilla); the page itself stays put.
    <div tabIndex={0} aria-label="About details"
      className="-mr-2 overflow-y-auto pr-2 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-primary/30 max-h-[max(360px,calc(100dvh-460px))]">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Card title="Personal Information">
          {hidden('personal') ? <Restricted /> : <>
          <Group title="Basic">
            <Row label="Date of birth" value={formatDate(employee.dob)} /><Row label="Gender" value={employee.gender} />
            <Row label="Qualification" value={employee.qualification} /><Row label="Experience" value={employee.experience} />
            <Row label="Marital status" value={employee.marital_status} /><Row label="Children" value={employee.children} />
          </Group>
          <Group title="Address">
            <Row label="Address" value={employee.address} /><Row label="City" value={employee.city} /><Row label="State" value={employee.state} />
            <Row label="Country" value={employee.country} /><Row label="Zip" value={employee.zip} />
          </Group>
          <Group title="Emergency contact">
            <Row label="Contact number" value={employee.emergency_contact} /><Row label="Contact name" value={employee.emergency_contact_name} />
            <Row label="Relation" value={employee.emergency_contact_relation} />
          </Group>
          </>}
        </Card>

        <Card title="Work Information">
          <Group>
            <Row label="Department" value={chip(summary.department)} />
            <Row label="Job Position" value={chip(summary.job_position)} />
            <Row label="Job Role" value={chip(summary.job_role)} />
            <Row label="Shift Information" value={chip(summary.shift)} />
            <Row label="Work Type" value={chip(summary.work_type)} />
            <Row label="Employee Type" value={chip(summary.employee_type)} />
            <Row label="Reporting Manager" value={work?.reporting_manager_id && summary.reporting_manager
              ? <Chip to={reaches(PERMISSIONS.employee.view, work.reporting_manager_id) ? paths.employee.view(work.reporting_manager_id) : undefined}><Avatar size="xs" />{summary.reporting_manager}</Chip> : null} />
            <Row label="Salary" value={contract
              ? <Chip onOpen={editContract && !isContractEnded(contract.contract_status) ? () => setContractWindow(contract.id) : undefined}><span className="text-muted-foreground">Basic</span> {contract.wage}</Chip>
              : createContract ? <Chip onOpen={() => setContractWindow('new')}>Create contract</Chip> : null} />
            {contract && isContractEnded(contract.contract_status) && createContract && <Row label="Contract" value={<Chip onOpen={() => setContractWindow('new')}>Create new contract</Chip>} />}
            <Row label="Company" value={chip(summary.company)} />
            <Row label="Work Location" value={work?.location} />
            <Row label="Work Email" value={work?.email} />
            <Row label="Work Phone" value={work?.mobile} />
            <Row label="Joining Date" value={formatDate(work?.date_joining)} />
            <Row label="Contract End Date" value={formatDate(contract?.contract_end_date)} />
            <Row label="Tags" value={tags.length ? (
              <span className="flex flex-wrap justify-end gap-1">{tags.map((tag) => <Badge key={tag.id} size="xs" color={tag.color ?? DEFAULT_TAG_COLOR} title={tag.name} className="max-w-[120px] truncate">{tag.name}</Badge>)}</span>
            ) : null} />
          </Group>
        </Card>

        <Card title="Bank Information">
          {hidden('sensitive') ? <Restricted /> : <Group>
            <Row label="Bank Name" value={bank?.bank_name} /><Row label="Account Number" value={bank?.account_number} />
            <Row label="Branch" value={bank?.branch} /><Row label="Bank Address" value={bank?.address} />
            <Row label="Bank Code #1" value={bank?.bank_code_1} /><Row label="Bank Code #2" value={bank?.bank_code_2} />
            <Row label="Country" value={bank?.country} /><Row label="State" value={bank?.state} /><Row label="City" value={bank?.city} />
          </Group>}
        </Card>
      </div>
      <ContractFormDialog target={contractWindow} employeeId={employee.id} onClose={() => setContractWindow(null)} />
    </div>
  );
}
