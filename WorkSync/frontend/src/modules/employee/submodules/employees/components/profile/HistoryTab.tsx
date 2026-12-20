import { useMemo } from 'react';
import { ArrowRight, History } from 'lucide-react';
import { formatDate, formatDateTime } from '@/utils/date';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useEmployeeHistory } from '@/hooks/queries/employee/useEmployeeProfile';
import { FormField } from '@/components/common/form-field';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import type { HistoryEntry, HistoryParams, HistorySort } from '../../types/profile.types';
import { initials } from '@/utils/avatar';
import { Badge } from '@/components/ui/badge';
import { useListValue } from '@/hooks/store/useListValue';

const MODELS = ['Personal Information', 'Work Information', 'Bank Information'];
const MODEL_OPTIONS = MODELS.map((currentModel) => ({ value: currentModel, label: currentModel }));
const SORT_OPTIONS = [{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }];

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
  <Badge tone={next ? 'success' : 'neutral'} size="xs" className="break-all">{value ?? 'None'}</Badge>
);

/** History tab: every saved change to the employee, filterable by section and date, newest first. */
export function HistoryTab({ employeeId, name }: { employeeId: number; name: string }) {
  const listKey = `employee.profile.history.${employeeId}`;
  const [model, setModel] = useListValue<string>(listKey, 'model', '');
  const [from, setFrom] = useListValue<string>(listKey, 'from', '');
  const [until, setTo] = useListValue<string>(listKey, 'until', '');
  const [sort, setSort] = useListValue<HistorySort>(listKey, 'sort', 'newest');
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <FormField type="select" name="history-model" label="Model" placeholder="All" className="w-48" options={MODEL_OPTIONS} value={model} onChange={setModel} />
        <FormField type="date" name="history-from" label="From" className="w-40" max={until || undefined} value={from} onChange={setFrom} />
        <FormField type="date" name="history-to" label="To" className="w-40" min={from || undefined} value={until} onChange={setTo} />
        <FormField type="select" name="history-sort" label="Sort" className="w-40" clearable={false} options={SORT_OPTIONS} value={sort} onChange={(value) => setSort(value as HistorySort)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Activity history</h2>
          <p className="text-[11px] text-muted-foreground">All changes made to this record</p>
        </div>
        <FormField type="search" name="search" value={searchText} onChange={setSearchText} placeholder="Search by field or value..." inputClassName="sm:w-64" />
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
                        <Badge tone="accent" size="xs" className="mt-1">{historyEntry.model} · {name}</Badge>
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
