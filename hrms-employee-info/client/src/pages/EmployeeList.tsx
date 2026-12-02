import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { api, qs } from '@/lib/api';
import { useApp } from '@/context';
import { DEFAULT_COLUMNS, LIST_COLUMNS, formatCell, type ListColumn } from '@/lib/fields';
import { EMPTY_FILTERS, toApplied, type FilterState } from '@/lib/employeeFilters';
import type { EmployeeRow, ID, Lookups, Paged } from '@/lib/types';
import Icon from '@/components/Icon';
import FilterPanel from '@/components/FilterPanel';
import { Button } from '@/components/ui/Button';
import { Badge, Chip, Dot, StatusBadge } from '@/components/ui/Badge';
import { Dropdown, MenuItem, MenuLabel } from '@/components/ui/Dropdown';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { Checkbox, FormRow, Select } from '@/components/ui/Field';
import { SearchBox } from '@/components/ui/SearchBox';
import { RowActions, SortLabel, Table, Td, Th, Tr } from '@/components/ui/Table';
import { Alert } from '@/components/ui/Alert';

const LS_COLS = 'peoplehub.employee.columns.v2';
const LS_PER_PAGE = 'peoplehub.employee.perPage';
const LS_MODE = 'peoplehub.employee.viewMode';
function read<T>(k: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? fallback; } catch { return fallback; }
}
function write(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

type SortState = { key: string; order: 'asc' | 'desc' };
type ViewMode = 'list' | 'card';

const fullName = (r: EmployeeRow) => `${r.first_name} ${r.last_name}`;

export default function EmployeeList() {
  const navigate = useNavigate();
  const { toast, lookups, meta, refreshLookups } = useApp();

  const [mode, setMode] = useState<ViewMode>(() => read<ViewMode>(LS_MODE, 'list'));
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filterState, setFilterState] = useState<FilterState>(EMPTY_FILTERS);
  const [showFilter, setShowFilter] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: 'employee_id', order: 'asc' });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(() => read(LS_PER_PAGE, 20));
  const [visibleCols, setVisibleCols] = useState<string[]>(() => {
    const saved = read<unknown>(LS_COLS, null);
    const valid = Array.isArray(saved) ? saved.filter((k) => LIST_COLUMNS.some((c) => c.key === k)) : [];
    return valid.length ? valid : DEFAULT_COLUMNS;
  });
  const [data, setData] = useState<Paged<EmployeeRow>>({ data: [], total: 0, page: 1, per_page: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<ID>>(new Set());
  const [confirm, setConfirm] = useState<{ ids: ID[]; label?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [massUpdate, setMassUpdate] = useState(false);

  const applied = useMemo(() => toApplied(filterState, lookups), [filterState, lookups]);
  const filters = useMemo(() => applied.flatMap((a) => a.criteria), [applied]);

  useEffect(() => { const t = setTimeout(() => setDebounced(search), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { setPage(1); }, [debounced, filters, perPage]);
  useEffect(() => { write(LS_COLS, visibleCols); }, [visibleCols]);
  useEffect(() => { write(LS_PER_PAGE, perPage); }, [perPage]);
  useEffect(() => { write(LS_MODE, mode); }, [mode]);

  const params = useMemo(() => ({
    search: debounced, filters: filters.length ? filters : undefined, sort: sort.key, order: sort.order,
  }), [debounced, filters, sort]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<Paged<EmployeeRow>>(`/employees${qs({ ...params, page, per_page: perPage })}`);
      // If the current page became empty (e.g. after deletes), step back.
      if (!res.data.length && res.total > 0 && page > 1) { setPage(Math.ceil(res.total / perPage)); return; }
      setData(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [params, page, perPage]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setSelected(new Set()); }, [params]);

  const columns = LIST_COLUMNS.filter((c) => visibleCols.includes(c.key));
  const rows = data.data;
  const pageAllChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const pageSomeChecked = rows.some((r) => selected.has(r.id));
  const lastPage = Math.max(1, Math.ceil(data.total / perPage));

  const togglePage = () => setSelected((s) => {
    const n = new Set(s);
    if (pageAllChecked) rows.forEach((r) => n.delete(r.id)); else rows.forEach((r) => n.add(r.id));
    return n;
  });
  const toggleOne = (id: ID) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
  const selectAllMatching = async () => {
    try { setSelected(new Set(await api.get<ID[]>(`/employees/ids${qs(params)}`))); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const onSort = (col: ListColumn) => {
    if (!col.sort) return;
    const key = col.sort;
    setSort((s) => ({ key, order: s.key === key && s.order === 'asc' ? 'desc' : 'asc' }));
  };

  const doDelete = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.ids.length === 1) await api.del(`/employees/${confirm.ids[0]}`);
      else await api.post('/employees/bulk-delete', { ids: confirm.ids });
      toast(confirm.ids.length === 1 ? 'Employee deleted successfully.' : `${confirm.ids.length} employees deleted successfully.`);
      setConfirm(null);
      setSelected(new Set());
      void refreshLookups();
      void load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = (ids?: ID[]) => {
    window.location.href = `/api/employees/export${qs({ ...params, ids: ids?.length ? ids.join(',') : undefined })}`;
  };

  const status = filterState.status;
  const setStatus = (s: FilterState['status']) => setFilterState((f) => ({ ...f, status: f.status === s ? 'any' : s }));

  return (
    <div>
      {/* Title row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Employees</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox placeholder="Search" value={search} onChange={setSearch} />
          <div className="flex gap-1" role="group" aria-label="View mode">
            <Button variant="outline" size="toggle" active={mode === 'list'} onClick={() => setMode('list')} aria-pressed={mode === 'list'} title="List view" aria-label="List view">
              <Icon name="list" size={17} />
            </Button>
            <Button variant="outline" size="toggle" active={mode === 'card'} onClick={() => setMode('card')} aria-pressed={mode === 'card'} title="Card view" aria-label="Card view">
              <Icon name="grid" size={16} />
            </Button>
          </div>
          <Button variant="outline" onClick={() => setShowFilter(true)} aria-label="Filter">
            <Icon name="filterLines" size={16} /> Filter
            {applied.length > 0 && <Badge tone="primary" size="dot" className="absolute -right-1.5 -top-1.5">{applied.length}</Badge>}
          </Button>
          <Dropdown align="right" trigger={({ toggle }) => (
            <Button variant="outline" onClick={toggle} aria-haspopup="menu"><Icon name="gear" size={16} /> Actions</Button>
          )}>
            {({ close }) => (
              <>
                <MenuItem onClick={() => { exportCsv(selected.size ? [...selected] : undefined); close(); }}>
                  <Icon name="download" size={15} /> {selected.size ? `Export selected (${selected.size})` : 'Export'}
                </MenuItem>
                <MenuItem disabled={!selected.size} onClick={() => { setMassUpdate(true); close(); }}>
                  <Icon name="edit" size={15} /> Bulk update
                </MenuItem>
                <MenuItem tone="danger" disabled={!selected.size} onClick={() => { setConfirm({ ids: [...selected] }); close(); }}>
                  <Icon name="trash" size={15} /> Bulk delete
                </MenuItem>
              </>
            )}
          </Dropdown>
          <Button onClick={() => navigate('/operations/employees/new')}><Icon name="plusSquare" size={16} /> Create</Button>
        </div>
      </div>

      {/* Select / status row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {selected.size === 0 ? (
            <Button variant="outlinePrimary" size="sm" className="h-[34px] px-4" onClick={() => void selectAllMatching()} disabled={!data.total}>
              Select ({data.total})
            </Button>
          ) : (
            <>
              <Button variant="outlinePrimary" size="sm" className="h-[34px] px-4" active onClick={() => setSelected(new Set())}>
                Unselect All
              </Button>
              <span className="text-xs text-ink-soft"><strong className="font-semibold text-primary">{selected.size}</strong> selected</span>
            </>
          )}
          {applied.map((a) => (
            <Chip key={a.id} onRemove={() => setFilterState(a.clear)}>{a.label}</Chip>
          ))}
          {applied.length > 1 && <Button variant="linkDanger" className="text-xs" onClick={() => setFilterState(EMPTY_FILTERS)}>Clear all</Button>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-[34px] px-4" active={status === 'inactive'} onClick={() => setStatus('inactive')} aria-pressed={status === 'inactive'}>
            <Dot tone="offline" /> Inactive
          </Button>
          <Button variant="outline" size="sm" className="h-[34px] px-4" active={status === 'active'} onClick={() => setStatus('active')} aria-pressed={status === 'active'}>
            <Dot tone="online" /> Active
          </Button>
        </div>
      </div>

      <Card look="list">
        {error ? (
          <Empty><span className="text-danger">{error}</span> <Button variant="link" onClick={() => void load()}>Retry</Button></Empty>
        ) : !loading && !rows.length ? (
          <Empty>
            <Icon name="users" size={40} className="text-ink-muted" />
            <p className="text-base text-ink-soft">No employees found</p>
            {(applied.length > 0 || debounced) && (
              <Button variant="link" className="text-xs" onClick={() => { setFilterState(EMPTY_FILTERS); setSearch(''); }}>Clear filters</Button>
            )}
          </Empty>
        ) : mode === 'card' ? (
          <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rows.map((r) => (
              <EmployeeCard key={r.id} r={r} selected={selected.has(r.id)} onToggle={() => toggleOne(r.id)}
                onOpen={() => navigate(`/operations/employees/${r.id}`)}
                onEdit={() => navigate(`/operations/employees/${r.id}/edit`)}
                onDelete={() => setConfirm({ ids: [r.id], label: fullName(r) })} />
            ))}
          </div>
        ) : (
          <Table wrapperClassName="max-h-[calc(100vh-290px)] overflow-y-auto">
            <thead>
              <tr>
                <Th pin="left" className="w-8 min-w-8 max-w-8 px-0 text-center">
                  <input type="checkbox" checked={pageAllChecked} aria-label="Select all on this page" onChange={togglePage} className="align-middle"
                    ref={(el) => { if (el) el.indeterminate = !pageAllChecked && pageSomeChecked; }} />
                </Th>
                {columns.map((c) => (
                  <Th key={c.key} pin={c.type === 'employee' ? 'left2' : 'none'} sortable={!!c.sort} onClick={() => onSort(c)} style={{ minWidth: c.width }}
                    aria-sort={c.sort && sort.key === c.sort ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sort ? <SortLabel label={c.label} dir={sort.key === c.sort ? sort.order : null} /> : c.label}
                  </Th>
                ))}
                <Th pin="right" className="w-[150px] min-w-[150px]">
                  <div className="flex items-center justify-between pl-2">
                    <span className="flex-1 text-center">Actions</span>
                    <ColumnChooser visible={visibleCols} onChange={setVisibleCols} />
                  </div>
                </Th>
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length && (
                <tr><td colSpan={columns.length + 2} className="p-10 text-center text-ink-soft">Loading…</td></tr>
              )}
              {rows.map((r) => (
                <Tr key={r.id} interactive selected={selected.has(r.id)} onClick={() => navigate(`/operations/employees/${r.id}`)}>
                  <Td pin="left" className="w-8 min-w-8 max-w-8 px-0 text-center" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" className="align-middle" checked={selected.has(r.id)} onChange={() => toggleOne(r.id)}
                      aria-label={`Select ${r.employee_id}`} />
                  </Td>
                  {columns.map((c) => (
                    <Td key={c.key} pin={c.type === 'employee' ? 'left2' : 'none'} style={{ minWidth: c.width }}
                      title={c.type === 'employee' ? `${fullName(r)} (${r.employee_id})` : formatCell(c, r[c.key as keyof EmployeeRow]) || undefined}>
                      {c.type === 'employee' ? (
                        <span className="flex items-center gap-2 text-ink-soft">
                          <Avatar size="xs" alt={fullName(r)} />
                          <span className="truncate">{fullName(r)} ({r.employee_id})</span>
                        </span>
                      ) : c.type === 'status' ? <StatusBadge status={r.employee_status} />
                        : formatCell(c, r[c.key as keyof EmployeeRow]) || <span className="text-ink-muted">None</span>}
                    </Td>
                  ))}
                  <Td pin="right" className="w-[150px]" onClick={(e) => e.stopPropagation()}>
                    <RowActions>
                      <Button variant="icon" size="row" title="Export" aria-label={`Export ${r.employee_id}`} onClick={() => exportCsv([r.id])}>
                        <Icon name="download" size={15} />
                      </Button>
                      <Button variant="icon" size="row" title="View" aria-label={`View ${r.employee_id}`} onClick={() => navigate(`/operations/employees/${r.id}`)}>
                        <Icon name="eye" size={15} />
                      </Button>
                      <Button variant="icon" size="row" title="Edit" aria-label={`Edit ${r.employee_id}`} onClick={() => navigate(`/operations/employees/${r.id}/edit`)}>
                        <Icon name="edit" size={15} />
                      </Button>
                      <Button variant="iconDanger" size="row" title="Delete" aria-label={`Delete ${r.employee_id}`}
                        onClick={() => setConfirm({ ids: [r.id], label: fullName(r) })}>
                        <Icon name="trash" size={15} />
                      </Button>
                    </RowActions>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}

        {/* Pagination */}
        {data.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-1 pt-3 text-xs text-ink-soft">
            <label className="flex items-center gap-2">
              Show
              <Select size="sm" className="w-[70px]" value={perPage} onChange={(e) => setPerPage(Number(e.target.value))}>
                {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
              entries
            </label>
            <div className="flex items-center gap-1.5">
              <span className="mr-2">Page {page} of {lastPage}</span>
              <PageBtn label="First page" disabled={page <= 1} onClick={() => setPage(1)}>«</PageBtn>
              <PageBtn label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icon name="chevronLeft" size={14} /></PageBtn>
              <PageBtn label="Next page" disabled={page >= lastPage} onClick={() => setPage(page + 1)}><Icon name="chevronRight" size={14} /></PageBtn>
              <PageBtn label="Last page" disabled={page >= lastPage} onClick={() => setPage(lastPage)}>»</PageBtn>
            </div>
          </div>
        )}
      </Card>

      {showFilter && (
        <FilterPanel value={filterState} nameOrId={search}
          onApply={(f, name) => { setFilterState(f); setSearch(name); setShowFilter(false); }}
          onClose={() => setShowFilter(false)} />
      )}
      {confirm && (
        <ConfirmDialog
          title="Are you sure?"
          message={confirm.ids.length === 1
            ? `Do you want to delete ${confirm.label ? `"${confirm.label}"` : 'this employee'}? This action cannot be undone.`
            : `Do you want to delete the ${confirm.ids.length} selected employees? This action cannot be undone.`}
          confirmLabel="Delete"
          busy={busy}
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirm(null)}
        />
      )}
      {massUpdate && (
        <MassUpdateModal ids={[...selected]} lookups={lookups} picklists={meta.picklists}
          onClose={() => setMassUpdate(false)}
          onDone={(n) => {
            setMassUpdate(false); setSelected(new Set()); toast(`${n} employee(s) updated successfully.`);
            void refreshLookups(); void load();
          }} />
      )}
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">{children}</div>
);

const PageBtn = ({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
    className="grid h-8 w-8 place-items-center rounded-md border border-primary-line bg-surface-button text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40">
    {children}
  </button>
);

interface CardProps {
  r: EmployeeRow; selected: boolean; onToggle: () => void; onOpen: () => void; onEdit: () => void; onDelete: () => void;
}

/** Card view tile: avatar with status dot, "Name (ID)", email, "Designation - (Department)", kebab menu. */
function EmployeeCard({ r, selected, onToggle, onOpen, onEdit, onDelete }: CardProps) {
  const meta = [r.designation_name, r.department_name ? `(${r.department_name})` : null].filter(Boolean).join(' - ');
  return (
    <div className={cn('group relative flex cursor-pointer items-center gap-3 rounded-md border bg-surface px-3.5 py-2 transition-colors',
      selected ? 'border-primary bg-primary-soft' : 'border-line-card hover:border-primary-line')}
      onClick={onOpen} role="link" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}>
      <input type="checkbox" checked={selected} onChange={onToggle} onClick={(e) => e.stopPropagation()}
        aria-label={`Select ${r.employee_id}`}
        className={cn('absolute left-1.5 top-1.5 transition-opacity', selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100')} />
      <Avatar size="md" status={r.employee_status === 'Active' ? 'online' : 'offline'} alt={`${r.first_name} ${r.last_name}`} />
      <div className="min-w-0 flex-1 py-2">
        <h5 className="mb-1 truncate text-base font-medium text-ink">{r.first_name} {r.last_name} ({r.employee_id})</h5>
        <span className="block truncate text-xs text-ink-meta">{r.email}</span>
        <span className="block truncate text-xs text-ink-meta">{meta || '—'}</span>
      </div>
      <div onClick={(e) => e.stopPropagation()} className="self-start pt-1">
        <Dropdown align="right" trigger={({ toggle }) => (
          <button type="button" onClick={toggle} aria-label={`Actions for ${r.employee_id}`}
            className="grid h-7 w-6 place-items-center rounded text-ink hover:text-primary">
            <Icon name="kebab" size={18} />
          </button>
        )}>
          {({ close }) => (
            <>
              <MenuItem onClick={() => { close(); onOpen(); }}><Icon name="eye" size={15} /> View</MenuItem>
              <MenuItem onClick={() => { close(); onEdit(); }}><Icon name="edit" size={15} /> Edit</MenuItem>
              <MenuItem tone="danger" onClick={() => { close(); onDelete(); }}><Icon name="trash" size={15} /> Delete</MenuItem>
            </>
          )}
        </Dropdown>
      </div>
    </div>
  );
}

function ColumnChooser({ visible, onChange }: { visible: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('');
  const toggle = (c: ListColumn) => {
    if (c.locked) return;
    onChange(visible.includes(c.key)
      ? visible.filter((k) => k !== c.key)
      : LIST_COLUMNS.map((x) => x.key as string).filter((k) => k === c.key || visible.includes(k)));
  };
  return (
    <Dropdown align="right" trigger={({ toggle: t }) => (
      <button type="button" onClick={t} title="Show / hide columns" aria-label="Show or hide columns"
        className="grid h-7 w-7 place-items-center rounded-md border border-line-card bg-surface-icon text-ink-icon hover:text-primary">
        <Icon name="sliders" size={14} />
      </button>
    )}>
      <div className="flex w-[260px] flex-col gap-2 px-3 pb-2 pt-1 text-left font-normal">
        <MenuLabel className="px-0">Columns ({visible.length})</MenuLabel>
        <SearchBox look="plain" width="auto" placeholder="Search columns" value={q} onChange={setQ} />
        <div className="flex max-h-[300px] flex-col overflow-y-auto">
          {LIST_COLUMNS.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())).map((c) => (
            <Checkbox key={c.key} label={c.label} checked={visible.includes(c.key)} disabled={c.locked} onChange={() => toggle(c)} />
          ))}
        </div>
        <Button variant="link" className="self-start text-xs" onClick={() => onChange(DEFAULT_COLUMNS)}>Reset to default</Button>
      </div>
    </Dropdown>
  );
}

const MASS_FIELDS: { key: string; label: string; source?: keyof Lookups }[] = [
  { key: 'department_id', label: 'Department', source: 'departments' },
  { key: 'designation_id', label: 'Designation', source: 'designations' },
  { key: 'location_id', label: 'Location', source: 'locations' },
  { key: 'reporting_manager_id', label: 'Reporting Manager', source: 'employees' },
  { key: 'role', label: 'Role' },
  { key: 'employment_type', label: 'Employment Type' },
  { key: 'employee_status', label: 'Employee Status' },
  { key: 'source_of_hire', label: 'Source of Hire' },
];

interface MassUpdateProps {
  ids: ID[]; lookups: Lookups; picklists: Record<string, string[]>;
  onClose: () => void; onDone: (updated: number) => void;
}

function MassUpdateModal({ ids, lookups, picklists, onClose, onDone }: MassUpdateProps) {
  const [field, setField] = useState(MASS_FIELDS[0].key);
  const [value, setValue] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const def = MASS_FIELDS.find((f) => f.key === field)!;
  const options = def.source
    ? lookups[def.source].map((o) => ({ value: String(o.id), label: o.name }))
    : (picklists[field] ?? []).map((o) => ({ value: o, label: o }));

  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      const res = await api.post<{ updated: number }>('/employees/mass-update', { ids, field, value: value === '' ? null : value });
      onDone(res.updated);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Bulk Update" onClose={onClose} footer={(
      <>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button onClick={() => void submit()} disabled={busy}><Icon name="check" size={14} /> {busy ? 'Updating…' : 'Update'}</Button>
      </>
    )}>
      <div className="flex flex-col gap-4">
        <p className="text-xs text-ink-soft">Update {ids.length} selected employee(s).</p>
        <FormRow label="Field" htmlFor="mu-field">
          <Select id="mu-field" value={field} onChange={(e) => { setField(e.target.value); setValue(''); }}>
            {MASS_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </Select>
        </FormRow>
        <FormRow label="Value" htmlFor="mu-value">
          <Select id="mu-value" value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">---------</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormRow>
        {err && <Alert>{err}</Alert>}
      </div>
    </Modal>
  );
}
