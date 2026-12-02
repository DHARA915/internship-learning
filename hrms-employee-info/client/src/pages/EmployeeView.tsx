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

const TABS = ['About', ...TABULAR_SECTIONS.map((t) => t.title), 'Reportees'];

interface ViewField { key: string; label: string; type?: FieldType; display?: keyof EmployeeRow }

export default function EmployeeView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast, refreshLookups } = useApp();
  const [emp, setEmp] = useState<EmployeeDetail | null>(null);
  const [tab, setTab] = useState('About');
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
      toast('Employee deleted successfully.');
      void refreshLookups();
      navigate('/operations/employees');
    } catch (e) { toast((e as Error).message, 'error'); setBusy(false); setConfirm(false); }
  };

  if (!emp) return <div className="p-16 text-center text-ink-soft">Loading…</div>;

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
    <div className="mx-auto max-w-[1184px] space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="link" className="text-xs font-medium" onClick={() => navigate('/operations/employees')}>
          <Icon name="arrowLeft" size={14} /> Back to Employees
        </Button>
        <div className="flex gap-1.5">
          <Button variant="outline" size="iconSm" disabled={!emp.prev_id} title="Previous employee" aria-label="Previous employee"
            onClick={() => navigate(`/operations/employees/${emp.prev_id}`)}><Icon name="chevronLeft" size={15} /></Button>
          <Button variant="outline" size="iconSm" disabled={!emp.next_id} title="Next employee" aria-label="Next employee"
            onClick={() => navigate(`/operations/employees/${emp.next_id}`)}><Icon name="chevronRight" size={15} /></Button>
        </div>
      </div>

      <Card look="panel" className="flex flex-wrap items-center gap-5">
        <Avatar size="xl" status={emp.employee_status === 'Active' ? 'online' : 'offline'} alt={`${emp.first_name} ${emp.last_name}`} />
        <div className="flex min-w-[240px] flex-1 flex-col items-start gap-2">
          <h1 className="text-xl font-semibold">
            {emp.first_name} {emp.last_name} <span className="text-base font-normal text-ink-muted">({emp.employee_id})</span>
          </h1>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-meta">
            {meta.filter(([, val]) => val).map(([icon, val]) => (
              <span key={icon} className="inline-flex items-center gap-1.5"><Icon name={icon} size={14} /> {val}</span>
            ))}
          </div>
          <StatusBadge status={emp.employee_status} />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate(`/operations/employees/${id}/edit`)}><Icon name="edit" size={15} /> Edit</Button>
          <Button variant="danger" onClick={() => setConfirm(true)}><Icon name="trash" size={15} /> Delete</Button>
        </div>
      </Card>

      <Card look="panel" className="pt-2">
        <TabList className="mb-5">
          {TABS.map((t) => (
            <Tab key={t} active={tab === t} onClick={() => setTab(t)}>
              {t}
              {t === 'Reportees' && emp.reportees.length > 0 && <CountPill>{emp.reportees.length}</CountPill>}
            </Tab>
          ))}
        </TabList>

        {tab === 'About' && [...FORM_SECTIONS, { title: 'System Fields', fields: SYSTEM_FIELDS }].map((s) => (
          <Section key={s.title} title={s.title}>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {(s.fields as ViewField[]).map((f) => (
                <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : undefined}>
                  <dt className="mb-1 text-xs font-medium text-ink-muted">{f.label}</dt>
                  <dd className="whitespace-pre-wrap break-words text-base text-ink">
                    {f.key === 'reporting_manager_id' && emp.reporting_manager_id
                      ? <Link className="text-primary hover:underline" to={`/operations/employees/${emp.reporting_manager_id}`}>
                          {emp.reporting_manager_name} ({emp.reporting_manager_emp_id})
                        </Link>
                      : (display(f) || <span className="text-ink-muted">None</span>)}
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
                        <Td key={c.key} variant="tabular" className="text-xs text-ink-soft">
                          {c.type === 'date' ? formatDate(r[c.key]) : c.type === 'checkbox' ? (r[c.key] ? 'Yes' : 'No') : String(r[c.key] ?? '')}
                        </Td>
                      ))}
                    </tr>
                  ))}
                  {!rows.length && <tr><Td variant="tabular" colSpan={t.columns.length} className="py-4 text-center text-xs text-ink-muted">No records found</Td></tr>}
                </tbody>
              </Table>
            </Section>
          );
        })}

        {tab === 'Reportees' && (
          <Section title="Direct Reportees">
            {emp.reportees.length ? (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
                {emp.reportees.map((r) => (
                  <li key={r.id}>
                    <Link to={`/operations/employees/${r.id}`}
                      className="flex items-center gap-3 rounded-md border border-line-card px-3.5 py-3 hover:border-primary-line">
                      <Avatar size="md" alt={r.name} />
                      <span className="min-w-0">
                        <span className="block truncate text-base font-medium text-ink">{r.name}</span>
                        <span className="block text-xs text-ink-meta">{r.employee_id}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-ink-muted">No reportees</p>}
          </Section>
        )}
      </Card>

      {confirm && (
        <ConfirmDialog
          message={`Do you want to delete "${emp.first_name} ${emp.last_name}"?${emp.reportees.length
            ? ` ${emp.reportees.length} employee(s) report to this person and will be left without a reporting manager.` : ''} This action cannot be undone.`}
          confirmLabel="Delete"
          busy={busy}
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  );
}
