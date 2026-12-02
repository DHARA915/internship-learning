import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useNavigate } from 'react-router-dom';
import { api, qs } from '@/lib/api';
import { useApp } from '@/context';
import { COLUMN_VIEWS, FILTER_FIELDS, LIST_COLUMNS, NO_VALUE_OPS, OPERATOR_LABELS, formatCell, type ListColumn } from '@/lib/fields';
import type { EmployeeRow, FilterCriterion, ID, Lookups, Paged } from '@/lib/types';
import Icon from '@/components/Icon';
import FilterPanel from '@/components/FilterPanel';
import { Button } from '@/components/ui/Button';
import { Badge, Chip, StatusBadge } from '@/components/ui/Badge';
import { Dropdown, MenuItem, MenuLabel } from '@/components/ui/Dropdown';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Photo } from '@/components/ui/Photo';
import { Checkbox, FormRow, Select } from '@/components/ui/Field';
import { SearchBox } from '@/components/ui/SearchBox';
import { RowActions, SortLabel, Table, Td, Th, Tr } from '@/components/ui/Table';
import { Alert } from '@/components/ui/Alert';

const LS_COLS = 'peoplehub.employee.columns';
const LS_PER_PAGE = 'peoplehub.employee.perPage';
function read<T>(k: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? fallback; } catch { return fallback; }
}
function write(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

type SortState = { key: string; order: 'asc' | 'desc' };

export default function EmployeeList() {
  const navigate = useNavigate();
  const { toast, lookups, meta, refreshLookups } = useApp();

  const [views, setViews] = useState([{ id: 'all', label: 'All Data' }]);
  const [showSearch, setShowSearch] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState('all');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState<FilterCriterion[]>([]);
  const [showFilter, setShowFilter] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: 'employee_id', order: 'asc' });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(() => read(LS_PER_PAGE, 10));
  const [visibleCols, setVisibleCols] = useState<string[]>(() => {
    const saved = read<unknown>(LS_COLS, null);
    const valid = Array.isArray(saved) ? saved.filter((k) => LIST_COLUMNS.some((c) => c.key === k)) : [];
    return valid.length ? valid : LIST_COLUMNS.filter((c) => c.default).map((c) => c.key);
  });
  const [data, setData] = useState<Paged<EmployeeRow>>({ data: [], total: 0, page: 1, per_page: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<ID>>(new Set());
  const [confirm, setConfirm] = useState<{ ids: ID[]; label?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [massUpdate, setMassUpdate] = useState(false);

  useEffect(() => { api.get<typeof views>('/employees/views').then(setViews).catch(() => {}); }, []);
  useEffect(() => { const t = setTimeout(() => setDebounced(search), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { setPage(1); }, [view, debounced, filters, perPage]);
  useEffect(() => { write(LS_COLS, visibleCols); }, [visibleCols]);
  useEffect(() => { write(LS_PER_PAGE, perPage); }, [perPage]);

  const params = useMemo(() => ({
    view, search: debounced, filters: filters.length ? filters : undefined, sort: sort.key, order: sort.order,
  }), [view, debounced, filters, sort]);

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
  useEffect(() => { setSelected(new Set()); }, [params, page, perPage]);

  const columns = LIST_COLUMNS.filter((c) => visibleCols.includes(c.key));
  const rows = data.data;
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someChecked = rows.some((r) => selected.has(r.id));

  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)));
  const toggleOne = (id: ID) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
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
      toast(confirm.ids.length === 1 ? 'Record deleted successfully' : `${confirm.ids.length} records deleted successfully`);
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

  const from = data.total ? (page - 1) * perPage + 1 : 0;
  const to = Math.min(page * perPage, data.total);
  const lastPage = Math.max(1, Math.ceil(data.total / perPage));
  const viewLabel = views.find((v) => v.id === view)?.label ?? 'All Data';
  const columnView = COLUMN_VIEWS.find((cv) => cv.columns.length === visibleCols.length && cv.columns.every((k) => visibleCols.includes(k)));
  const colSpan = columns.length + 2;

  return (
    <div className={cn('flex flex-col items-stretch gap-3 md:flex-row md:items-start',
      expanded && 'fixed inset-0 z-40 overflow-auto bg-canvas p-4')}>
      {showFilter && <FilterPanel applied={filters} onApply={setFilters} onClose={() => setShowFilter(false)} />}

      <section className="min-w-0 flex-1">
        {/* Toolbar (sits on the page background) */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Dropdown trigger={({ toggle }) => (
              <Button variant="select" size="lg" className="w-[250px] max-w-[60vw]" onClick={toggle} aria-haspopup="listbox">
                <span className="truncate">{columnView?.label ?? 'Custom View'}</span>
                <Icon name="chevronDown" size={16} className="text-ink-soft" />
              </Button>
            )}>
              {({ close }) => (
                <div className="py-1.5" role="listbox">
                  {COLUMN_VIEWS.map((cv) => (
                    <MenuItem key={cv.id} selected={cv.id === columnView?.id} onClick={() => { setVisibleCols(cv.columns); close(); }}>
                      {cv.label}
                    </MenuItem>
                  ))}
                </div>
              )}
            </Dropdown>
            <ColumnChooser visible={visibleCols} onChange={setVisibleCols}
              trigger={(toggle) => <Button variant="link" className="text-base" onClick={toggle}>Edit</Button>} />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {showSearch && <SearchBox placeholder="Search employee" value={search} onChange={setSearch} className="h-9 border-transparent shadow-tool" />}
            <Dropdown align="right" trigger={({ toggle }) => (
              <Button variant="select" size="lg" className="w-[200px]" onClick={toggle} aria-haspopup="listbox">
                <span className="truncate">{viewLabel}</span>
                <Icon name="chevronDown" size={16} className="text-ink-soft" />
              </Button>
            )}>
              {({ close }) => (
                <div className="py-1.5" role="listbox">
                  {views.map((v) => (
                    <MenuItem key={v.id} selected={v.id === view} onClick={() => { setView(v.id); close(); }}>{v.label}</MenuItem>
                  ))}
                </div>
              )}
            </Dropdown>
            <Button size="lg" onClick={() => navigate('/operations/employees/new')}>Add Employee(s)</Button>
            <Button variant="tool" size="iconLg" active={showSearch} title="Search" aria-label="Search" aria-pressed={showSearch}
              onClick={() => { if (showSearch) setSearch(''); setShowSearch((v) => !v); }}>
              <Icon name="search" size={17} />
            </Button>
            <Button variant="tool" size="iconLg" active={expanded} title={expanded ? 'Collapse' : 'Expand'}
              aria-label={expanded ? 'Collapse' : 'Expand'} onClick={() => setExpanded((v) => !v)}>
              <Icon name={expanded ? 'collapse' : 'expand'} size={17} />
            </Button>
            <Button variant="tool" size="iconLg" active={showFilter} onClick={() => setShowFilter((s) => !s)}
              title="Filter" aria-label="Filter" aria-pressed={showFilter}>
              <Icon name="filterLines" size={18} />
              {filters.length > 0 && <Badge tone="primary" size="dot" className="absolute -right-1.5 -top-1.5">{filters.length}</Badge>}
            </Button>
            <Dropdown align="right" trigger={({ toggle }) => (
              <Button variant="tool" size="iconLg" onClick={toggle} title="More actions" aria-label="More actions"><Icon name="more" size={18} /></Button>
            )}>
              {({ close }) => (
                <div className="py-1.5">
                  <MenuItem onClick={() => { exportCsv(); close(); }}><Icon name="download" /> Export</MenuItem>
                </div>
              )}
            </Dropdown>
          </div>
        </div>

        <div className="overflow-hidden rounded-md border border-line bg-surface">
          {/* Applied filter chips */}
          {filters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3.5 py-2">
              {filters.map((f) => (
                <Chip key={f.field} onRemove={() => setFilters(filters.filter((x) => x.field !== f.field))}>
                  {filterLabel(f, lookups)}
                </Chip>
              ))}
              <Button variant="link" onClick={() => setFilters([])}>Clear all</Button>
            </div>
          )}

          {/* Bulk action bar */}
          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 border-b border-line bg-primary-soft/60 px-3.5 py-2">
              <span><strong className="font-semibold">{selected.size}</strong> record{selected.size > 1 ? 's' : ''} selected</span>
              <Button variant="secondary" size="sm" onClick={() => setMassUpdate(true)}><Icon name="edit" /> Mass Update</Button>
              <Button variant="secondary" size="sm" onClick={() => exportCsv([...selected])}><Icon name="download" /> Export</Button>
              <Button variant="dangerOutline" size="sm" onClick={() => setConfirm({ ids: [...selected] })}><Icon name="trash" /> Delete</Button>
              <Button variant="link" onClick={() => setSelected(new Set())}>Clear selection</Button>
            </div>
          )}

          <Table wrapperClassName={cn('overflow-y-auto', expanded ? 'max-h-[calc(100vh-170px)]' : 'max-h-[calc(100vh-260px)]')}>
            <thead>
              <tr>
                <Th className="w-[72px] px-0 text-center">
                  <ColumnChooser visible={visibleCols} onChange={setVisibleCols} trigger={(toggle) => (
                    <Button variant="ghost" size="iconSm" onClick={toggle} title="Customize columns" aria-label="Customize columns">
                      <Icon name="listSettings" size={18} />
                    </Button>
                  )} />
                </Th>
                <Th className="w-[56px] text-center">
                  <input type="checkbox" checked={allChecked} aria-label="Select all" onChange={toggleAll} className="align-middle"
                    ref={(el) => { if (el) el.indeterminate = !allChecked && someChecked; }} />
                </Th>
                {columns.map((c) => (
                  <Th key={c.key} sortable={!!c.sort} onClick={() => onSort(c)} style={{ minWidth: c.width }}
                    aria-sort={c.sort && sort.key === c.sort ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sort ? <SortLabel label={c.label} dir={sort.key === c.sort ? sort.order : null} /> : c.label}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length && <EmptyRow colSpan={colSpan}>Loading…</EmptyRow>}
              {!loading && error && (
                <EmptyRow colSpan={colSpan}>
                  <span className="text-danger">{error}</span> <Button variant="link" onClick={() => void load()}>Retry</Button>
                </EmptyRow>
              )}
              {!loading && !error && !rows.length && (
                <EmptyRow colSpan={colSpan}>
                  <div className="flex flex-col items-center gap-1.5 text-ink-faint">
                    <Icon name="users" size={36} />
                    <p className="text-md text-ink-muted">No records found</p>
                    {(filters.length > 0 || debounced) && (
                      <Button variant="link" onClick={() => { setFilters([]); setSearch(''); }}>Clear filters</Button>
                    )}
                  </div>
                </EmptyRow>
              )}
              {rows.map((r) => (
                <Tr key={r.id} interactive selected={selected.has(r.id)} onClick={() => navigate(`/operations/employees/${r.id}`)}>
                  <Td className="w-[72px] px-1" onClick={(e) => e.stopPropagation()}>
                    <RowActions>
                      <Button variant="ghost" size="iconSm" title="Edit" aria-label={`Edit ${r.employee_id}`}
                        onClick={() => navigate(`/operations/employees/${r.id}/edit`)}><Icon name="edit" /></Button>
                      <Button variant="ghostDanger" size="iconSm" title="Delete" aria-label={`Delete ${r.employee_id}`}
                        onClick={() => setConfirm({ ids: [r.id], label: `${r.first_name} ${r.last_name}` })}><Icon name="trash" /></Button>
                    </RowActions>
                  </Td>
                  <Td className="w-[56px] text-center" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" className="align-middle" checked={selected.has(r.id)} onChange={() => toggleOne(r.id)}
                      aria-label={`Select ${r.employee_id}`} />
                  </Td>
                  {columns.map((c) => (
                    <Td key={c.key}>
                      {c.type === 'photo' ? <Photo alt={`${r.first_name} ${r.last_name}`} />
                        : c.type === 'status' ? <StatusBadge status={r.employee_status} />
                          : formatCell(c, r[c.key as keyof EmployeeRow])}
                    </Td>
                  ))}
                </Tr>
              ))}
            </tbody>
          </Table>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3.5 py-2 text-ink-muted">
            <label className="flex items-center gap-2">
              Records per page
              <Select size="sm" className="w-16" value={perPage} onChange={(e) => setPerPage(Number(e.target.value))}>
                {[10, 20, 30, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </label>
            <div className="flex items-center gap-1">
              <span className="mr-2">{from} - {to} of {data.total}</span>
              <Button variant="ghost" size="iconSm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><Icon name="chevronLeft" /></Button>
              <Button variant="ghost" size="iconSm" disabled={page >= lastPage} onClick={() => setPage(page + 1)} aria-label="Next page"><Icon name="chevronRight" /></Button>
            </div>
          </div>
        </div>
      </section>

      {confirm && (
        <ConfirmDialog
          title="Delete"
          message={confirm.ids.length === 1
            ? `Are you sure you want to delete ${confirm.label ? `"${confirm.label}"` : 'this record'}? This action cannot be undone.`
            : `Are you sure you want to delete the ${confirm.ids.length} selected records? This action cannot be undone.`}
          busy={busy}
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirm(null)}
        />
      )}
      {massUpdate && (
        <MassUpdateModal ids={[...selected]} lookups={lookups} picklists={meta.picklists}
          onClose={() => setMassUpdate(false)}
          onDone={(n) => {
            setMassUpdate(false); setSelected(new Set()); toast(`${n} record(s) updated successfully`);
            void refreshLookups(); void load();
          }} />
      )}
    </div>
  );
}

function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return <tr><td colSpan={colSpan} className="border-b border-line p-10 text-center text-ink-muted">{children}</td></tr>;
}

function filterLabel(f: FilterCriterion, lookups: Lookups): string {
  const def = FILTER_FIELDS.find((x) => x.field === f.field);
  if (!def) return f.field;
  let val = '';
  if (!NO_VALUE_OPS.includes(f.op) && f.value !== undefined) {
    if (def.type === 'lookup' && def.source && Array.isArray(f.value)) {
      val = (f.value as (string | number)[]).map((id) => lookups[def.source!].find((o) => o.id === id)?.name ?? id).join(', ');
    } else if (Array.isArray(f.value)) {
      val = f.value.join(f.op === 'between' ? ' – ' : ', ');
    } else {
      val = String(f.value);
    }
  }
  return `${def.label} ${OPERATOR_LABELS[f.op]}${val ? ` ${val}` : ''}`;
}

interface ColumnChooserProps {
  visible: string[]; onChange: (v: string[]) => void; trigger: (toggle: () => void) => ReactNode;
}

function ColumnChooser({ visible, onChange, trigger }: ColumnChooserProps) {
  const [q, setQ] = useState('');
  const toggle = (c: ListColumn) => {
    if (c.locked) return;
    onChange(visible.includes(c.key)
      ? visible.filter((k) => k !== c.key)
      : LIST_COLUMNS.map((x) => x.key as string).filter((k) => k === c.key || visible.includes(k)));
  };
  return (
    <Dropdown trigger={({ toggle: t }) => trigger(t)}>
      <div className="flex w-[260px] flex-col gap-2 px-3 pb-3 pt-2 text-left font-normal text-ink">
        <MenuLabel className="p-0">Columns ({visible.length})</MenuLabel>
        <SearchBox size="sm" width="auto" placeholder="Search columns" value={q} onChange={setQ} />
        <div className="flex max-h-[300px] flex-col overflow-y-auto">
          {LIST_COLUMNS.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())).map((c) => (
            <Checkbox key={c.key} label={c.label} checked={visible.includes(c.key)} disabled={c.locked} onChange={() => toggle(c)} />
          ))}
        </div>
        <Button variant="link" className="self-start" onClick={() => onChange(COLUMN_VIEWS[0].columns)}>
          Reset to default
        </Button>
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
    <Modal title="Mass Update" onClose={onClose} footer={(
      <>
        <Button onClick={() => void submit()} disabled={busy}>{busy ? 'Updating…' : 'Update'}</Button>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
      </>
    )}>
      <div className="flex flex-col gap-3">
        <p className="text-ink-muted">Update {ids.length} selected record(s).</p>
        <FormRow layout="compact" label="Field" htmlFor="mu-field">
          <Select id="mu-field" value={field} onChange={(e) => { setField(e.target.value); setValue(''); }}>
            {MASS_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </Select>
        </FormRow>
        <FormRow layout="compact" label="Value" htmlFor="mu-value">
          <Select id="mu-value" value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">-Select-</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormRow>
        {err && <Alert>{err}</Alert>}
      </div>
    </Modal>
  );
}
