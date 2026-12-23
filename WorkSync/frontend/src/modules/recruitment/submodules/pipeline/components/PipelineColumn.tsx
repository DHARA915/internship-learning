import { useState } from 'react';
import { ChevronsLeft } from 'lucide-react';
import { useDroppable } from '@dnd-kit/core';
import { ActionsMenu, type MenuAction } from '@/components/common/ActionsMenu';
import { FormField } from '@/components/common/form-field';
import { Badge } from '@/components/ui/badge';
import type { Candidate } from '../../candidates/types/candidate.types';
import type { RecruitmentStage } from '../../recruitments/types/recruitment.types';
import { PipelineCard } from './PipelineCard';

interface Props {
  stage: RecruitmentStage; candidates: Candidate[]; droppable: boolean; draggable: boolean; onCardClick: (candidate: Candidate) => void; onRejectCard: (candidate: Candidate) => void;
  canManageStages: boolean; onEditStage: () => void; onDeleteStage: () => void;
}

/** One stage column of the board: its candidates (searchable by name), and a drop target for moving one in (while the viewer may move candidates at all). */
export function PipelineColumn({ stage, candidates, droppable, draggable, onCardClick, onRejectCard, canManageStages, onEditStage, onDeleteStage }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: String(stage.id), disabled: !droppable });
  const [search, setSearch] = useState('');
  const shown = search.trim() ? candidates.filter((candidate) => candidate.name.toLowerCase().includes(search.trim().toLowerCase())) : candidates;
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
      <div className="border-b border-border px-2 py-1.5">
        <FormField type="search" name="search" value={search} onChange={setSearch} placeholder={`Search ${stage.name}…`} inputClassName="h-7 w-full sm:w-full" />
      </div>
      <div ref={setNodeRef} className={`flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors ${isOver && droppable ? 'bg-primary/5' : ''}`}>
        {shown.map((candidate) => <PipelineCard key={candidate.id} candidate={candidate} draggable={draggable} onClick={() => onCardClick(candidate)} onReject={() => onRejectCard(candidate)} />)}
        {shown.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-soft">{search.trim() ? 'No matching candidates' : 'No candidates'}</p>}
      </div>
    </div>
  );
}
