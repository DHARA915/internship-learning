import * as Popover from '@radix-ui/react-popover';
import { Users } from 'lucide-react';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useAudiencePreview } from '@/hooks/queries/employee/usePolicies';
import type { AudienceIds } from '../../types/policy.types';

const plural = (count: number) => `${count} employee${count === 1 ? '' : 's'}`;

/** "Visible to N employees · View list": who the picks reach right now, each person once. */
export function AudiencePreview({ audience }: { audience: AudienceIds }) {
  const picks = useDebounce(audience, 400);
  const any = picks.employee_ids.length + picks.department_ids.length + picks.job_position_ids.length > 0;
  const { data, isFetching, isError } = useAudiencePreview(picks, any);
  if (!any) return null;

  return (
    <div aria-live="polite" className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs">
      <Users className="size-3.5 text-muted-foreground" />
      {isError ? <span className="text-destructive">Could not count the employees</span> : !data ? <span>Counting…</span> : (
        <>
          <span className={isFetching ? 'opacity-60' : undefined}>Visible to <strong>{plural(data.count)}</strong></span>
          {data.count > 0 && (
            <Popover.Root>
              <Popover.Trigger className="text-primary hover:underline">View list</Popover.Trigger>
              <Popover.Portal>
                <Popover.Content align="start" sideOffset={6} className="z-[90] max-h-72 w-80 overflow-y-auto rounded-md border border-border bg-card p-2 text-xs shadow-pop">
                  <ul>
                    {data.employees.map((employee) => (
                      <li key={employee.id} className="flex justify-between gap-3 rounded px-2 py-1.5 hover:bg-muted">
                        <span className="truncate font-medium">{employee.name}</span>
                        <span className="shrink-0 truncate text-muted-foreground">{[employee.department, employee.job_position].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                  {data.count > data.employees.length && <p className="px-2 pt-1 text-muted-foreground">and {data.count - data.employees.length} more</p>}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </>
      )}
    </div>
  );
}
