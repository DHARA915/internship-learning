import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Pencil } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { Pagination } from '@/components/common/Pagination';
import { AppliedFilters, FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useShiftRoster } from '@/hooks/queries/employee/useShiftRoster';
import { formatDate } from '@/utils/date';
import { PAGE_SIZES } from '@/constants/app';
import { PersonCell } from '../../requests/components/requestCells';
import { addDays, daysIn, shiftRosterFilterSections, today, weekOf } from '../constants/shiftRoster.filters';
import { shiftRosterService } from '../services/shiftRoster.service';
import type { RosterCell, RosterRow, RosterSource, ShiftRosterParams } from '../types/shiftRoster.types';
import { WorkScheduleToolbar } from './WorkScheduleToolbar';
import { RosterEditDialog, type RosterEditTarget } from './RosterEditDialog';
import { Badge } from '@/components/ui/badge';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'employee.work-schedules.roster';

const shiftRosterPermissions = PERMISSIONS.shiftRoster;

const SOURCE: Record<RosterSource, string> = {
  roster: 'Roster change', request: 'Approved request', rotation: 'Rotation', regular: 'Regular shift',
};
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });
const dayHead = (date: string) => ({ weekday: WEEKDAY.format(new Date(`${date}T00:00:00`)), label: DAY_MONTH.format(new Date(`${date}T00:00:00`)) });

/** Layout of a day's chip; its colour is the `Badge` tone. */
const CHIP = 'w-[92px] max-w-full justify-center';
/** Table cell box: a thin border round every cell with a small gap between them (Horilla's roster grid). */
const BOX = 'border border-border rounded-[3px]';

/** One day: the shift as an indigo badge, OFF as an amber one; days that were changed (roster, request, rotation) carry a small dot. */
function CellBody({ cell }: { cell: RosterCell }) {
  const tip = [SOURCE[cell.source], cell.start_time && cell.end_time ? `${cell.start_time} – ${cell.end_time}` : null].filter(Boolean).join(' · ');
  const dot = cell.source !== 'regular' && <span aria-hidden className="mr-1.5 size-1.5 shrink-0 rounded-full bg-primary" />;
  if (cell.off) return <Badge tone="warning" title={tip} className={CHIP}>{dot}OFF</Badge>;
  if (!cell.shift_name) return <span className="text-xs text-text-soft" title="No shift">-</span>;
  return <Badge tone="indigo" title={`${cell.shift_name} · ${tip}`} className={CHIP}>{dot}<span className="truncate">{cell.shift_name}</span></Badge>;
}

/**
 * Employee → Work Schedules → Shift Roster (Horilla's Roster Planner): "Select (N)", then one row per employee and one column per
 * day, scrolling sideways for long ranges. Everyone sees the days of the employees their role reaches; those who may edit click a day
 * from today on to change it (or mark it OFF); never their own days. What each cell shows (a roster change, an approved request, a
 * rotation or the regular shift) is worked out by the server. Actions → Export takes the selected employees, or all.
 */
export function ShiftRosterTab() {
  const { can, employeeId: employeeId } = usePermission();
  const { data: lookups } = useScopedLookups(shiftRosterPermissions.view);
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim());
  const [filters, setFilters] = useListValue<FilterValues>(LIST_KEY, 'filters', {});
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useListValue<number>(LIST_KEY, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(LIST_KEY, 'perPage', PAGE_SIZES[0] ?? 20);
  const [editing, setEditing] = useState<RosterEditTarget | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const [weekFrom, weekTo] = weekOf(today());
  const from = filters.date_from || weekFrom;
  const until = filters.date_to || (filters.date_from ? addDays(filters.date_from, 6) : weekTo);
  const params: ShiftRosterParams = { ...filters, name_or_badge: search || filters.name_or_badge || undefined, date_from: from, date_to: until, page, per_page: perPage };
  const query = useShiftRoster(params);
  const data = query.data;
  const sections = useMemo(() => shiftRosterFilterSections(lookups), [lookups]);
  const chips = describeFilters(sections, filters);
  const editable = useMemo(() => new Set(data?.editable_ids ?? []), [data]);
  const canEdit = can(shiftRosterPermissions.edit);
  const todayIso = today();
  const rowIds = useMemo(() => (data?.rows ?? []).map((rosterRow) => rosterRow.employee.id), [data]);
  const picked = rowIds.filter((id) => selected.has(id));
  const toggleAll = () => setSelected(picked.length === rowIds.length ? new Set() : new Set(rowIds));
  const toggle = (id: number) => setSelected((previousSelected) => { const updated = new Set(previousSelected); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });

  const move = (days: number) => { setFilters((previousFilters) => ({ ...previousFilters, date_from: addDays(from, days), date_to: addDays(until, days) })); setPage(1); setSelected(new Set()); };
  const span = daysIn(from, until);

  const cellFor = (row: RosterRow, cell: RosterCell) => {
    const body = <CellBody cell={cell} />;
    if (!canEdit || !editable.has(row.employee.id) || cell.date < (data?.editable_from ?? todayIso)) return body;
    return (
      <Button variant="bare" type="button" aria-label={`Edit ${row.employee.name} on ${formatDate(cell.date)}`} onClick={() => setEditing({ employee: row.employee, cell })}
        className="group relative -m-1 inline-flex max-w-full items-center gap-1 rounded-md p-1 transition-colors hover:bg-accent">
        {body}<Pencil className="size-3 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      </Button>
    );
  };

  return (
    <section aria-label="Shift Roster" className="overflow-hidden rounded-md border border-border">
      <WorkScheduleToolbar title="Roster Planner" search={searchText} onSearch={(value) => { setSearchText(value); setPage(1); }} filterCount={chips.length}
        onFilter={() => setFilterOpen(true)}
        actions={[can(shiftRosterPermissions.export) && { label: picked.length ? `Export (${picked.length})` : 'Export', icon: <Download className="size-4" />, onSelect: () => shiftRosterService.exportCsv({ ...params, ids: picked.length ? picked.join(',') : undefined }) }]} />
      <div className="p-2 sm:px-2.5">
        <div className="mx-1 mt-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          <SelectionBar total={rowIds.length} selected={picked.length} onSelectAll={toggleAll} onClear={() => setSelected(new Set())} />
          <div className="flex items-center gap-1.5 text-xs text-text-soft">
            <Button variant="outline" size="icon" aria-label="Previous days" className="size-8" onClick={() => move(-span)}><ChevronLeft className="size-4" /></Button>
            <span className="min-w-[140px] text-center">{formatDate(from)} – {formatDate(until)}</span>
            <Button variant="outline" size="icon" aria-label="Next days" className="size-8" onClick={() => move(span)}><ChevronRight className="size-4" /></Button>
          </div>
        </div>
        <AppliedFilters items={chips} onRemove={(value) => setFilters(({ [value]: _, ...rest }) => rest)} onClearAll={() => { setFilters({}); setPage(1); }} />
        {query.error
          ? <EmptyState title={query.error.message}><Button variant="link" onClick={() => void query.refetch()}>Retry</Button></EmptyState>
          : query.isLoading ? <p className="p-6 text-center text-sm text-text-soft">Loading…</p>
          : !data?.rows.length ? <EmptyState title={search || chips.length ? 'No employees match' : 'No records available at the moment'} />
          : (
            <div className="max-h-[calc(100dvh-380px)] overflow-auto rounded-md border border-border">
              <table className="w-full min-w-max border-separate text-sm [border-spacing:3px]">
                <thead>
                  <tr>
                    <th scope="col" className={cn('sticky top-0 left-0 z-30 w-11 min-w-11 bg-card px-3 py-2.5', BOX)}>
                      <FormField type="checkbox" name="select-all-employees" aria-label="Select all employees" value={picked.length === rowIds.length && rowIds.length > 0} onChange={toggleAll} />
                    </th>
                    <th scope="col" className={cn('sticky top-0 left-11 z-30 min-w-[210px] bg-card px-3 py-2.5 text-left font-semibold', BOX)}>Employee</th>
                    <th scope="col" className={cn('sticky top-0 z-20 min-w-[130px] bg-card px-3 py-2.5 text-left font-semibold', BOX)}>Department</th>
                    {data.days.map((day) => {
                      const heading = dayHead(day);
                      return (
                        <th key={day} scope="col" className={cn('sticky top-0 z-20 min-w-[120px] bg-card px-2 py-2 text-center font-medium', BOX)}>
                          <span className={cn('inline-block rounded-md px-2.5 py-0.5 leading-tight', day === todayIso ? 'bg-primary text-white' : 'text-text-soft')}>
                            <span className="block text-sm font-semibold">{heading.weekday}</span><span className="block text-xs">{heading.label}</span>
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => {
                    // The signed-in person's own row: first in the list, and in a dull tint.
                    const mine = row.employee.id === employeeId;
                    const tint = mine ? 'bg-accent' : 'bg-card';
                    return (
                    <tr key={row.employee.id} aria-current={mine || undefined}>
                      <td className={cn('sticky left-0 z-10 w-11 px-3 py-2', BOX, tint)}>
                        <FormField type="checkbox" name="select-employee" aria-label={`Select ${row.employee.name}`} value={selected.has(row.employee.id)} onChange={() => toggle(row.employee.id)} />
                      </td>
                      <th scope="row" className={cn('sticky left-11 z-10 px-3 py-2 text-left font-normal', BOX, tint)}>
                        <span className="flex items-center gap-2"><PersonCell person={row.employee} />{mine && <Badge tone="accent" size="xs">You</Badge>}</span>
                      </th>
                      <td className={cn('px-3 py-2 text-text-soft', BOX, tint)}><span className="block max-w-[150px] truncate" title={row.employee.department ?? undefined}>{row.employee.department ?? '-'}</span></td>
                      {row.cells.map((cell) => (
                        <td key={cell.date} className={cn('px-2 py-2 text-center align-middle', BOX, mine ? 'bg-accent' : cell.date === todayIso ? 'bg-accent/40' : 'bg-card')}>{cellFor(row, cell)}</td>
                      ))}
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        {!!data?.total && <Pagination page={data.page} perPage={data.per_page} total={data.total} onPage={(currentPage) => { setPage(currentPage); setSelected(new Set()); }} onPerPage={(currentPerPage) => { setPerPage(currentPerPage); setPage(1); setSelected(new Set()); }} />}
      </div>
      <RosterEditDialog target={editing} shifts={data?.shifts ?? []} onClose={() => setEditing(null)} />
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Roster Planner" sections={sections} values={filters}
        onApply={(filterValues) => { setFilters(filterValues); setPage(1); setSelected(new Set()); setFilterOpen(false); }} />
    </section>
  );
}
