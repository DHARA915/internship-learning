import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import type { Candidate } from '../../candidates/types/candidate.types';

interface Props { candidate: Candidate; draggable: boolean; onClick: () => void; onReject: () => void }

/** One candidate card on the Pipeline board; draggable while the board allows moving candidates at all. Its menu offers Reject wherever the server says the viewer may. */
export function PipelineCard({ candidate, draggable, onClick, onReject }: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: String(candidate.id), disabled: !draggable });
  const actions: MenuAction[] = [{ label: 'View details', onSelect: onClick }];
  if (candidate.can.reject) actions.push({ label: 'Reject', tone: 'danger', onSelect: onReject });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform) }} {...(draggable ? { ...attributes, ...listeners } : {})}
      className={`touch-none rounded-lg border border-border bg-card p-3 text-sm shadow-sm transition-shadow hover:shadow-md ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'z-10 opacity-60 shadow-md' : ''}`}>
      <div className="flex items-start gap-2">
        <Button variant="bare" onClick={onClick} className="flex min-w-0 flex-1 flex-col gap-1 text-left">
          <span className="flex items-center gap-2">
            <Avatar size="xs" />
            <span className="truncate font-medium text-foreground">{candidate.name}</span>
          </span>
          <span className="truncate text-xs text-text-soft">Email : <span className="text-foreground">{candidate.email}</span></span>
          <span className="truncate text-xs text-text-soft">Position : <span className="text-foreground">{candidate.open_job_title}</span></span>
        </Button>
        <ActionsMenu label={`Actions for ${candidate.name}`} actions={actions} />
      </div>
    </div>
  );
}
