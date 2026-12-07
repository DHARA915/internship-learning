import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { EmptyState } from '@/components/common/EmptyState';
import { Pagination } from '@/components/common/Pagination';
import { AppliedFilters, FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useShiftRoster } from '@/hooks/queries/employee/useShiftRoster';
import { formatDate } from '@/utils/date';
import { PAGE_SIZES } from '@/constants/app';
import { PersonCell } from '../../requests/components/requestCells';
import { addDays, daysIn, shiftRosterFilterSections, today, weekOf } from '../constants/shiftRoster.filters';
import { shiftRosterService } from '../services/shiftRoster.service';
import type { RosterCell, RosterRow, RosterSource, ShiftRosterParams } from '../types/shiftRoster.types';
import { WorkScheduleToolbar } from './WorkScheduleToolbar';
import { RosterEditDialog, type RosterEditTarget } from './RosterEditDialog';

const P = PERMISSIONS.shiftRoster;

/** Each shift keeps one colour (the same name always gets the same one). */
const TONES = [
  'bg-cyan-50 text-cyan-800 border-cyan-200', 'bg-purple-50 text-purple-800 border-purple-200', 'bg-green-50 text-green-800 border-green-200',
  'bg-amber-50 text-amber-800 border-amber-200', 'bg-pink-50 text-pink-800 border-pink-200', 'bg-blue-50 text-blue-800 border-blue-200',
  'bg-orange-50 text-orange-800 border-orange-200', 'bg-teal-50 text-teal-800 border-teal-200',
];
const toneOf = (name: string) => TONES[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % TONES.length]!;

const SOURCE: Record<RosterSource, { label: string; dot: string }> = {
  roster: { label: 'Roster change', dot: 'bg-primary' },
  request: { label: 'Approved request', dot: 'bg-success' },
  rotation: { label: 'Rotation', dot: 'bg-purple-500' },
  regular: { label: 'Regular shift', dot: 'bg-border' },
};
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });
const dayHead = (d: string) => ({ weekday: WEEKDAY.format(new Date(`${d}T00:00:00`)), label: DAY_MONTH.format(new Date(`${d}T00:00:00`)) });

function CellBody({ cell }: { cell: RosterCell }) {
  const tip = [SOURCE[cell.source].label, cell.start_time && cell.end_time ? `${cell.start_time} – ${cell.end_time}` : null].filter(Boolean).join(' · ');
  if (cell.off) return <span title={tip} className="inline-flex items-center gap-1.5 text-xs font-medium text-text-soft"><span className={cn('size-1.5 rounded-full', SOURCE[cell.source].dot)} />OFF</span>;
  if (!cell.shift_name) return <span className="text-xs text-text-soft" title="No shift">-</span>;
  return (
    <span title={tip} className={cn('inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium', toneOf(cell.shift_name))}>
      <span className={cn('size-1.5 shrink-0 rounded-full', SOURCE[cell.source].dot)} /><span className="truncate">{cell.shift_name}</span>
    </span>
  );
}

/**
 * Employee → Work Schedules → Shift Roster (Horilla's Roster Planner): one row per employee, one column per day, scrolling
 * sideways for long ranges. Everyone sees the days of the employees their role reaches; those who may edit click a day
 * from today on to change it (or mark it OFF). What each cell shows (a roster change, an approved request, a rotation or the
 * regular shift) is worked out by the server.
 */
export function ShiftRosterTab() {
  const { can } = usePermission();
  const { data: lookups } = useEmployeeLookups();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [filters, setFilters] = useState<FilterValues>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(PAGE_SIZES[0] ?? 20);
  const [editing, setEditing] = useState<RosterEditTarget | null>(null);

  const [weekFrom, weekTo] = weekOf(today());
  const from = filters.date_from || weekFrom;
  const to = filters.date_to || (filters.date_from ? addDays(filters.date_from, 6) : weekTo);
  const params: ShiftRosterParams = { ...filters, name_or_badge: search || filters.name_or_badge || undefined, date_from: from, date_to: to, page, per_page: perPage };
  const query = useShiftRoster(params);
  const data = query.data;
  const sections = useMemo(() => shiftRosterFilterSections(lookups), [lookups]);
  const chips = describeFilters(sections, filters);
  const editable = useMemo(() => new Set(data?.editable_ids ?? []), [data]);
  const canEdit = can(P.edit);
  const todayIso = today();

  const move = (days: number) => { setFilters((f) => ({ ...f, date_from: addDays(from, days), date_to: addDays(to, days) })); setPage(1); };
  const setRange = (patch: { date_from?: string; date_to?: string }) => { setFilters((f) => ({ ...f, date_from: from, date_to: to, ...patch })); setPage(1); };
  const span = daysIn(from, to);

  const cellFor = (row: RosterRow, cell: RosterCell) => {
    const body = <CellBody cell={cell} />;
    if (!canEdit || !editable.has(row.employee.id) || cell.date < (data?.editable_from ?? todayIso)) return body;
    return (
      <button type="button" aria-label={`Edit ${row.employee.name} on ${formatDate(cell.date)}`} onClick={() => setEditing({ employee: row.employee, cell })}
        className="group relative -m-1 flex max-w-full items-center gap-1 rounded-md p-1 text-left transition-colors hover:bg-accent">
        {body}<Pencil className="size-3 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      </button>
    );
  };

  return (
    <section aria-label="Shift Roster" className="overflow-hidden rounded-md border border-border">
      <WorkScheduleToolbar title="Roster Planner" search={searchText} onSearch={(v) => { setSearchText(v); setPage(1); }} filterCount={chips.length}
        onFilter={() => setFilterOpen(true)} actions={{ selectedCount: 0, onExport: can(P.export) ? () => shiftRosterService.exportCsv(params) : undefined }} />
      <div className="p-2 sm:px-2.5">
        <div className="mx-1 mt-1 mb-3 flex flex-wrap items-end gap-3">
          <Button variant="outline" size="icon" aria-label="Previous" onClick={() => move(-span)}><ChevronLeft className="size-4" /></Button>
          <FormField type="date" name="date_from" id="sr-from" label="From" value={from} onChange={(v) => v && setRange({ date_from: v, date_to: to < v ? addDays(v, 6) : to })} />
          <FormField type="date" name="date_to" id="sr-to" label="To" value={to} onChange={(v) => v && setRange({ date_to: v })} />
          <Button variant="outline" size="icon" aria-label="Next" onClick={() => move(span)}><ChevronRight className="size-4" /></Button>
          <Button variant="outline" onClick={() => { setFilters(({ date_from: _a, date_to: _b, ...rest }) => rest); setPage(1); }}>This week</Button>
          <ul className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-soft" aria-label="What a cell shows">
            {Object.values(SOURCE).map((s) => <li key={s.label} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-full', s.dot)} />{s.label}</li>)}
          </ul>
        </div>
        <AppliedFilters items={chips} onRemove={(k) => setFilters(({ [k]: _, ...rest }) => rest)} onClearAll={() => { setFilters({}); setPage(1); }} />
        {query.error
          ? <EmptyState title={query.error.message}><Button variant="link" onClick={() => void query.refetch()}>Retry</Button></EmptyState>
          : query.isLoading ? <p className="p-6 text-center text-sm text-text-soft">Loading…</p>
          : !data?.rows.length ? <EmptyState title={search || chips.length ? 'No employees match' : 'No records available at the moment'} />
          : (
            <div className="max-h-[calc(100dvh-380px)] overflow-auto rounded-md border border-border">
              <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th scope="col" className="sticky top-0 left-0 z-30 min-w-[210px] border-b border-border bg-muted px-3 py-2 text-left font-semibold">Employee</th>
                    <th scope="col" className="sticky top-0 z-20 min-w-[130px] border-b border-border bg-muted px-3 py-2 text-left font-semibold">Department</th>
                    {data.days.map((d) => {
                      const h = dayHead(d);
                      return (
                        <th key={d} scope="col" className={cn('sticky top-0 z-20 min-w-[130px] border-b border-border bg-muted px-3 py-2 text-left font-semibold', d === todayIso && 'text-primary')}>
                          <span className="block text-xs font-medium text-text-soft">{h.weekday}</span>{h.label}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.employee.id} className="hover:bg-muted/40">
                      <th scope="row" className="sticky left-0 z-10 border-b border-border bg-surface px-3 py-2 text-left font-normal"><PersonCell person={row.employee} /></th>
                      <td className="border-b border-border px-3 py-2 text-text-soft">{row.employee.department ?? '-'}</td>
                      {row.cells.map((cell) => (
                        <td key={cell.date} className={cn('border-b border-border px-3 py-2 align-middle', cell.date === todayIso && 'bg-accent/40')}>{cellFor(row, cell)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {!!data?.total && <Pagination page={data.page} perPage={data.per_page} total={data.total} onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1); }} />}
      </div>
      <RosterEditDialog target={editing} shifts={data?.shifts ?? []} onClose={() => setEditing(null)} />
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Roster Planner" sections={sections} values={filters}
        onApply={(v) => { setFilters(v); setPage(1); setFilterOpen(false); }} />
    </section>
  );
}
