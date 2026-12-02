import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { useApp } from '@/context';
import { FORM_SECTIONS, SYSTEM_FIELDS, TABULAR_SECTIONS, formatDate, formatDateTime, type FieldType } from '@/lib/fields';
import type { EmployeeDetail, EmployeeRow } from '@/lib/types';
import Icon, { type IconName } from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { CountPill, StatusBadge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Tab, TabList } from '@/components/ui/Tabs';
import { Table, Td, Th } from '@/components/ui/Table';

const TABS = ['Profile', ...TABULAR_SECTIONS.map((t) => t.title), 'Reportees'];

interface ViewField { key: string; label: string; type?: FieldType; display?: keyof EmployeeRow }

export default function EmployeeView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast, refreshLookups } = useApp();
  const [emp, setEmp] = useState<EmployeeDetail | null>(null);
  const [tab, setTab] = useState('Profile');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEmp(null);
    api.get<EmployeeDetail>(`/employees/${id}`).then(setEmp)
      .catch((e: Error) => { toast(e.message, 'error'); navigate('/operations/employees'); });
  }, [id, navigate, toast]);

  const doDelete = async () => {
    setBusy(true);
    try {
      await api.del(`/employees/${id}`);
      toast('Record deleted successfully');
      void refreshLookups();
      navigate('/operations/employees');
    } catch (e) { toast((e as Error).message, 'error'); setBusy(false); setConfirm(false); }
  };

  if (!emp) return <div className="p-16 text-center text-ink-muted">Loading…</div>;

  const rec = emp as unknown as Record<string, unknown>;
  const display = (f: ViewField): string => {
    if (f.type === 'lookup' && f.display) return String(emp[f.display] ?? '');
    if (f.type === 'date') return formatDate(rec[f.key]);
    if (f.type === 'datetime') return formatDateTime(rec[f.key]);
    return rec[f.key] == null ? '' : String(rec[f.key]);
  };

  const meta: [IconName, string | null][] = [
    ['badge', emp.designation_name], ['building', emp.department_name], ['mapPin', emp.location_name],
    ['mail', emp.email], ['phone', emp.work_phone],
  ];

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="mb-2.5 flex items-center justify-between">
        <Button variant="link" onClick={() => navigate('/operations/employees')}><Icon name="chevronLeft" /> Employee Information</Button>
        <div className="flex gap-0.5">
          <Button variant="ghost" size="iconSm" disabled={!emp.prev_id} title="Previous record" aria-label="Previous record"
            onClick={() => navigate(`/operations/employees/${emp.prev_id}`)}><Icon name="chevronLeft" /></Button>
          <Button variant="ghost" size="iconSm" disabled={!emp.next_id} title="Next record" aria-label="Next record"
            onClick={() => navigate(`/operations/employees/${emp.next_id}`)}><Icon name="chevronRight" /></Button>
        </div>
      </div>

      <Card padding="md" className="flex flex-wrap items-start gap-[18px]">
        <Avatar first={emp.first_name} last={emp.last_name} size="lg" />
        <div className="flex min-w-[240px] flex-1 flex-col items-start gap-2">
          <h2 className="text-[19px] font-bold">
            {emp.first_name} {emp.last_name} <span className="text-lg font-normal text-ink-muted">· {emp.employee_id}</span>
          </h2>
          <div className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-ink-muted">
            {meta.filter(([, val]) => val).map(([icon, val]) => (
              <span key={icon} className="inline-flex items-center gap-1.5"><Icon name={icon} size={14} /> {val}</span>
            ))}
          </div>
          <StatusBadge status={emp.employee_status} />
        </div>
        <div className="flex gap-2">
          <Button onClick={() => navigate(`/operations/employees/${id}/edit`)}><Icon name="edit" /> Edit</Button>
          <Button variant="dangerOutline" onClick={() => setConfirm(true)}><Icon name="trash" /> Delete</Button>
        </div>
      </Card>

      <TabList className="mb-3 mt-3.5">
        {TABS.map((t) => (
          <Tab key={t} active={tab === t} onClick={() => setTab(t)}>
            {t}
            {t === 'Reportees' && emp.reportees.length > 0 && <CountPill>{emp.reportees.length}</CountPill>}
          </Tab>
        ))}
      </TabList>

      {tab === 'Profile' && [...FORM_SECTIONS, { title: 'System Fields', fields: SYSTEM_FIELDS }].map((s) => (
        <Section key={s.title} title={s.title}>
          <dl className="grid grid-cols-1 gap-x-10 gap-y-3 md:grid-cols-2">
            {(s.fields as ViewField[]).map((f) => (
              <div key={f.key} className="grid grid-cols-1 gap-1 sm:grid-cols-[170px_1fr] sm:gap-3">
                <dt className="text-ink-muted sm:text-right">{f.label}</dt>
                <dd className="whitespace-pre-wrap break-words">
                  {f.key === 'reporting_manager_id' && emp.reporting_manager_id
                    ? <Link className="text-primary hover:underline" to={`/operations/employees/${emp.reporting_manager_id}`}>
                        {emp.reporting_manager_name} ({emp.reporting_manager_emp_id})
                      </Link>
                    : (display(f) || <span className="text-ink-muted">-</span>)}
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      ))}

      {TABULAR_SECTIONS.filter((t) => t.title === tab).map((t) => {
        const rows = emp[t.key] as unknown as Record<string, unknown>[];
        return (
          <Section key={t.key} title={t.title}>
            <Table variant="tabular">
              <thead><tr>{t.columns.map((c) => <Th key={c.key} variant="tabular">{c.label}</Th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={String(r.id)}>
                    {t.columns.map((c) => (
                      <Td key={c.key} variant="tabular">
                        {c.type === 'date' ? formatDate(r[c.key]) : c.type === 'checkbox' ? (r[c.key] ? 'Yes' : 'No') : String(r[c.key] ?? '')}
                      </Td>
                    ))}
                  </tr>
                ))}
                {!rows.length && <tr><Td variant="tabular" colSpan={t.columns.length} className="text-center text-ink-muted">No records found</Td></tr>}
              </tbody>
            </Table>
          </Section>
        );
      })}

      {tab === 'Reportees' && (
        <Section title="Direct Reportees">
          {emp.reportees.length ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
              {emp.reportees.map((r) => {
                const [first, ...rest] = r.name.split(' ');
                return (
                  <li key={r.id} className="flex items-center gap-2.5 rounded-md border border-line p-2.5">
                    <Avatar first={first} last={rest.join(' ')} size="sm" />
                    <Link className="text-primary hover:underline" to={`/operations/employees/${r.id}`}>{r.name}</Link>
                    <span className="text-ink-muted">{r.employee_id}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-ink-muted">No reportees</p>}
        </Section>
      )}

      {confirm && (
        <ConfirmDialog
          title="Delete"
          message={`Are you sure you want to delete "${emp.first_name} ${emp.last_name}"?${emp.reportees.length
            ? ` ${emp.reportees.length} employee(s) report to this person and will be left without a reporting manager.` : ''} This action cannot be undone.`}
          busy={busy}
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  );
}
