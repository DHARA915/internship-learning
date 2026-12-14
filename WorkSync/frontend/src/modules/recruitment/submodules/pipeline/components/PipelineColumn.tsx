import { ChevronsLeft } from 'lucide-react';
import { useDroppable } from '@dnd-kit/core';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import { Badge } from '@/components/ui/badge';
import type { Candidate } from '../../candidates/types/candidate.types';
import type { RecruitmentStage } from '../../recruitments/types/recruitment.types';
import { PipelineCard } from './PipelineCard';

interface Props {
  stage: RecruitmentStage; candidates: Candidate[]; droppable: boolean; draggable: boolean; onCardClick: (candidate: Candidate) => void;
  canManageStages: boolean; onEditStage: () => void; onDeleteStage: () => void;
}

/** One stage column of the board: its candidates, and a drop target for moving one in (while the viewer may move candidates at all). */
export function PipelineColumn({ stage, candidates, droppable, draggable, onCardClick, canManageStages, onEditStage, onDeleteStage }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: String(stage.id), disabled: !droppable });
  const actions: MenuAction[] = canManageStages
    ? [{ label: 'Edit Stage', onSelect: onEditStage }, { label: 'Delete Stage', tone: 'danger', onSelect: onDeleteStage }]
    : [];
  return (
    <div className="flex h-full w-72 shrink-0 flex-col rounded-lg bg-muted/40">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <ChevronsLeft className="size-4 shrink-0 text-text-soft" aria-hidden="true" />
        <Badge tone="primary" size="round">{candidates.length}</Badge>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{stage.name}</p>
        <ActionsMenu label={`Actions for ${stage.name} stage`} actions={actions} />
      </div>
      <div ref={setNodeRef} className={`flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors ${isOver && droppable ? 'bg-primary/5' : ''}`}>
        {candidates.map((candidate) => <PipelineCard key={candidate.id} candidate={candidate} draggable={draggable} onClick={() => onCardClick(candidate)} />)}
        {candidates.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-soft">No candidates</p>}
      </div>
    </div>
  );
}
