import { useDroppable } from '@dnd-kit/core';
import { Badge } from '@/components/ui/badge';
import { STAGE_TYPE_LABEL } from '../../configuration/constants/stageTypes';
import type { Candidate } from '../../candidates/types/candidate.types';
import type { RecruitmentStage } from '../../recruitments/types/recruitment.types';
import { PipelineCard } from './PipelineCard';

interface Props { stage: RecruitmentStage; candidates: Candidate[]; droppable: boolean; draggable: boolean; onCardClick: (candidate: Candidate) => void }

/** One stage column of the board: its candidates, and a drop target for moving one in (while the viewer may move candidates at all). */
export function PipelineColumn({ stage, candidates, droppable, draggable, onCardClick }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: String(stage.id), disabled: !droppable });
  return (
    <div className="flex w-72 shrink-0 flex-col rounded-lg bg-muted/40">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{stage.name}</p>
          <p className="text-[11px] text-text-soft">{STAGE_TYPE_LABEL[stage.stage_type]}</p>
        </div>
        <Badge tone="neutral" size="dot">{candidates.length}</Badge>
      </div>
      <div ref={setNodeRef} className={`flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors ${isOver && droppable ? 'bg-primary/5' : ''}`}>
        {candidates.map((candidate) => <PipelineCard key={candidate.id} candidate={candidate} draggable={draggable} onClick={() => onCardClick(candidate)} />)}
        {candidates.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-soft">No candidates</p>}
      </div>
    </div>
  );
}
