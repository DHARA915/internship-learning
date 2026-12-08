import { ArrowRight } from 'lucide-react';
import { ChartCard } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { RotationAssign } from '../../work-schedules/types/rotationAssign.types';

function Line({ title, row }: { title: string; row: RotationAssign | null }) {
  return (
    <li className="rounded-lg border border-border px-4 py-3">
      <p className="text-xs font-semibold tracking-wider text-text-soft uppercase">{title}</p>
      {!row ? <p className="mt-1 text-sm text-text-soft">Not on a rotation</p> : (
        <>
          <p className="mt-1 text-sm font-semibold">{row.rotation.name} <span className="font-normal text-text-soft">· {row.rotate}</span></p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
            {row.current_item?.name ?? 'Starts ' + formatDate(row.start_date)}
            {row.next_item && row.next_switch && <><ArrowRight className="size-3.5 text-text-soft" /><span>{row.next_item.name}</span><span className="text-xs text-text-soft">on {formatDate(row.next_switch)}</span></>}
          </p>
        </>
      )}
    </li>
  );
}

/** Where the signed-in employee is in their shift and work type rotations, and what comes next. */
export function MyRotations({ shift, workType }: { shift: RotationAssign | null; workType: RotationAssign | null }) {
  return (
    <ChartCard title="My Rotations" subtitle="Current and next on your rotating schedules">
      <ul className="flex flex-col gap-3"><Line title="Rotating Shift" row={shift} /><Line title="Rotating Work Type" row={workType} /></ul>
    </ChartCard>
  );
}
