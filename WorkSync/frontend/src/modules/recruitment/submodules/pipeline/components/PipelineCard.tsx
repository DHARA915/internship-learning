import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { STATE_TONE } from '@/components/common/stateColors';
import { CANDIDATE_STATUS } from '../../candidates/constants/candidate.status';
import type { Candidate } from '../../candidates/types/candidate.types';

/** One candidate card on the Pipeline board; draggable while the board allows moving candidates at all. */
export function PipelineCard({ candidate, draggable, onClick }: { candidate: Candidate; draggable: boolean; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: String(candidate.id), disabled: !draggable });
  const status = CANDIDATE_STATUS[candidate.status];
  return (
    <Button variant="bare" ref={setNodeRef} onClick={onClick} {...(draggable ? { ...attributes, ...listeners } : {})}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`block w-full touch-none rounded-lg border border-border bg-card p-3 text-left text-sm shadow-sm transition-shadow hover:shadow-md ${draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${isDragging ? 'z-10 opacity-60 shadow-md' : ''}`}>
      <p className="truncate font-medium text-foreground">{candidate.name}</p>
      <p className="mt-0.5 truncate text-xs text-text-soft">{candidate.email}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        {candidate.source_name && <span className="truncate text-xs text-text-soft">{candidate.source_name}</span>}
        <Badge tone={STATE_TONE[status.state]} size="sm">{status.label}</Badge>
      </div>
    </Button>
  );
}
