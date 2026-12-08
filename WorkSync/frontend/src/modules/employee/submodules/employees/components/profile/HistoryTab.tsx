import { useMemo, useState } from 'react';
import { ArrowRight, History } from 'lucide-react';
import { formatDate, formatDateTime } from '@/utils/date';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useEmployeeHistory } from '@/hooks/queries/employee/useEmployeeProfile';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { SearchInput } from '@/components/common/SearchInput';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import type { HistoryEntry, HistoryParams, HistorySort } from '../../types/profile.types';
import { initials } from '@/utils/avatar';

const MODELS = ['Personal Information', 'Work Information', 'Bank Information'];

const dayKey = (iso: string) => new Date(iso).toDateString();
function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return formatDate(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`);
}
const summary = (historyEntry: HistoryEntry) => {
  const first = historyEntry.changes[0]?.field.toLowerCase() ?? 'details';
  const more = historyEntry.changes.length - 1;
  return more > 0 ? `updated ${first} and ${more} other field${more > 1 ? 's' : ''}` : `updated ${first}`;
};

const Value = ({ v: value, next }: { v: string | null; next?: boolean }) => (
  <span className={`rounded px-1.5 py-0.5 text-[11.5px] break-all ${next ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground'}`}>{value ?? 'None'}</span>
);

/** History tab: every saved change to the employee, filterable by section and date, newest first. */
export function HistoryTab({ employeeId, name }: { employeeId: number; name: string }) {
  const [model, setModel] = useState('');
  const [from, setFrom] = useState('');
  const [until, setTo] = useState('');
  const [sort, setSort] = useState<HistorySort>('newest');
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim(), 300);
  const params: HistoryParams = { model: model || undefined, from: from || undefined, to: until || undefined, sort, search: search || undefined };
  const { data, isPending, isError, error } = useEmployeeHistory(employeeId, params);

  const days = useMemo(() => {
    const groups: { key: string; label: string; items: HistoryEntry[] }[] = [];
    for (const historyEntry of data ?? []) {
      const key = dayKey(historyEntry.created_at);
      const last = groups[groups.length - 1];
      if (last?.key === key) last.items.push(historyEntry); else groups.push({ key, label: dayLabel(historyEntry.created_at), items: [historyEntry] });
    }
    return groups;
  }, [data]);

  const label = 'mb-1 block text-[11px] font-medium text-muted-foreground';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-48"><span className={label}>Model</span>
          <Select aria-label="Model" value={model} onChange={(event) => setModel(event.target.value)}>
            <option value="">All</option>{MODELS.map((currentModel) => <option key={currentModel} value={currentModel}>{currentModel}</option>)}
          </Select>
        </label>
        <label className="w-40"><span className={label}>From</span><Input type="date" aria-label="From" value={from} max={until || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="w-40"><span className={label}>To</span><Input type="date" aria-label="To" value={until} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
        <label className="w-40"><span className={label}>Sort</span>
          <Select aria-label="Sort" value={sort} onChange={(event) => setSort(event.target.value as HistorySort)}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          </Select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Activity history</h2>
          <p className="text-[11px] text-muted-foreground">All changes made to this record</p>
        </div>
        <SearchInput value={searchText} onChange={setSearchText} placeholder="Search by field or value..." className="sm:w-64" />
      </div>

      {isPending ? <PageLoader inline /> : isError ? <p className="py-6 text-center text-sm text-destructive">{(error as Error).message}</p> : !days.length ? (
        <EmptyState icon={History} title={model || from || until || search ? 'No changes match these filters' : 'No changes have been recorded yet'} />
      ) : (
        <ol aria-label="Activity history" className="space-y-5">
          {days.map((day) => (
            <li key={day.key}>
              <p className="mb-2 text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">{day.label}</p>
              <ol className="space-y-3 border-l-2 border-primary-line pl-4">
                {day.items.map((historyEntry) => (
                  <li key={historyEntry.id} className="relative rounded-lg border border-border p-3">
                    <span aria-hidden className="absolute top-4 -left-[23px] size-2.5 rounded-full bg-primary ring-4 ring-card" />
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success-soft text-[10px] font-bold text-success">{initials(historyEntry.changed_by_name ?? '')}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px]"><span className="font-semibold">{historyEntry.changed_by_name ?? 'Unknown'}</span> <span className="text-muted-foreground">{summary(historyEntry)}</span></p>
                        <span className="mt-1 inline-block rounded bg-accent px-1.5 py-0.5 text-[11px] text-primary">{historyEntry.model} · {name}</span>
                      </div>
                      <time dateTime={historyEntry.created_at} className="text-[11px] text-muted-foreground">{formatDateTime(historyEntry.created_at)}</time>
                    </div>
                    <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 pl-10 md:grid-cols-2">
                      {historyEntry.changes.map((change) => (
                        <div key={change.field} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
                          <dt className="w-36 shrink-0 text-foreground/80">{change.field}</dt>
                          <dd className="flex min-w-0 flex-wrap items-center gap-1.5"><Value v={change.old} /><ArrowRight className="size-3 text-muted-foreground" /><Value v={change.new} next /></dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
