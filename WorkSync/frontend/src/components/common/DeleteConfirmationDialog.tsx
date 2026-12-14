import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { PageLoader } from '@/components/common/PageLoader';

/** One kind of related record, with its count and, when known, who they are (shown on request, not forced into view). */
export interface DeleteUsageGroup {
  key: string;
  label: string;
  count: number;
  items?: { label: string; sublabel?: string }[];
}

/** What deleting one record would affect, as the backend's usage endpoint returns it: pass `blocked`, `related` and `blocked_hint` straight through as props. */
export interface DeleteUsage {
  record_label: string;
  blocked: DeleteUsageGroup[];
  related: DeleteUsageGroup[];
  blocked_hint?: string;
}

export interface DeleteConfirmationDialogProps {
  open: boolean;
  /** What is being deleted, named for the person ("Applied (Financial Analyst Hiring)"). */
  recordLabel: string;
  /** While the related-records breakdown is still loading. */
  loading?: boolean;
  busy?: boolean;
  /** Still depends on this record: deleting is refused while any group here has a count above 0. */
  blocked: DeleteUsageGroup[];
  /** Removed automatically along with this record; shown so the person knows what else goes with it. */
  related?: DeleteUsageGroup[];
  /** Shown instead of the checkboxes while something blocks the delete; explains what to do first. */
  blockedHint?: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

const CHECKS = [
  'I have reviewed the related records shown above.',
  'I understand this action cannot be undone.',
  'I confirm deleting this record, along with the related records shown above.',
];

/**
 * THE dialog for deleting a record that other records depend on: shows what is protected (blocks the delete) and what is only related
 * (removed automatically with it), with the details available per group, and gates the delete behind three acknowledgements. Use the plain
 * `ActionDialog` for an ordinary delete with nothing to show; use this one once there is a usage breakdown to show first.
 */
export function DeleteConfirmationDialog({ open, recordLabel, loading, busy, blocked, related = [], blockedHint, onConfirm, onOpenChange }: DeleteConfirmationDialogProps) {
  const [checked, setChecked] = useState([false, false, false]);
  useEffect(() => { if (open) setChecked([false, false, false]); }, [open]);

  const isBlocked = blocked.some((group) => group.count > 0);
  const hasAnything = blocked.length > 0 || related.length > 0;
  const allChecked = checked.every(Boolean);

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !busy && onOpenChange(nextOpen)}>
      {open && (
        <DialogContent size="md" title="Delete Confirmation"
          footer={(
            <>
              <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
              {!loading && !isBlocked && (
                <Button variant="destructive" disabled={busy || !allChecked} onClick={onConfirm}>{busy ? 'Deleting…' : 'Delete'}</Button>
              )}
            </>
          )}>
          {loading ? <PageLoader inline /> : (
            <div className="space-y-4">
              <p className="text-sm text-text-soft">
                Deleting the record &quot;<span className="font-medium text-foreground">{recordLabel}</span>&quot;
                {hasAnything ? ' would affect the following related records:' : ' has no other records depending on it.'}
              </p>

              {hasAnything && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {blocked.length > 0 && <UsageCard title="Protected Records" tone="danger" groups={blocked} />}
                  {related.length > 0 && <UsageCard title="Other Related Records" tone="warning" groups={related} />}
                </div>
              )}

              {isBlocked ? (
                <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {blockedHint ?? 'Resolve the protected records above before deleting this.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {CHECKS.map((label, index) => (
                    <label key={label} className="flex items-start gap-2 text-sm text-foreground">
                      <input type="checkbox" className="mt-0.5 shrink-0" checked={checked[index]}
                        onChange={() => setChecked((previousChecked) => previousChecked.map((value, checkIndex) => (checkIndex === index ? !value : value)))} />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

function UsageCard({ title, tone, groups }: { title: string; tone: 'danger' | 'warning'; groups: DeleteUsageGroup[] }) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  return (
    <div className={cn('rounded-lg border p-3', tone === 'danger' ? 'border-destructive/30 bg-destructive/5' : 'border-warning/30 bg-warning-soft')}>
      <p className={cn('mb-2 text-sm font-semibold', tone === 'danger' ? 'text-destructive' : 'text-warning')}>{title}</p>
      <div className="space-y-1">
        {groups.map((group) => (
          <div key={group.key}>
            <Button variant="bare" disabled={!group.items?.length} onClick={() => setExpandedKey((current) => (current === group.key ? null : group.key))}
              className="flex w-full items-center gap-1.5 text-left text-sm text-foreground disabled:cursor-default">
              {group.items?.length
                ? (expandedKey === group.key ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />)
                : <span className="inline-block w-3.5 shrink-0" />}
              <span>{group.label} : {group.count}</span>
            </Button>
            {expandedKey === group.key && !!group.items?.length && (
              <ul className="mt-1 ml-5 space-y-0.5 text-xs text-text-soft">
                {group.items.map((item) => <li key={`${item.label}-${item.sublabel ?? ''}`}>{item.label}{item.sublabel ? ` — ${item.sublabel}` : ''}</li>)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
