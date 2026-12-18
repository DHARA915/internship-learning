import { useState } from 'react';
import { toast } from 'sonner';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { Button } from '@/components/ui/button';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { useRecruitmentMutations, useStageUsage } from '@/hooks/queries/recruitment/useRecruitments';
import { CANDIDATE_COLUMNS, CANDIDATE_PRIMARY_COLUMN } from '../../candidates/constants/candidate.columns';
import type { Candidate } from '../../candidates/types/candidate.types';
import type { RecruitmentStage } from '../../recruitments/types/recruitment.types';
import { StageFormDialog, type StageFormTarget } from '../../recruitments/components/StageFormDialog';
import { usePipelineBoard, usePipelineMutations } from '../hooks/usePipeline';
import { PipelineColumn } from './PipelineColumn';
import { RejectCandidateDialog, type RejectTarget } from './RejectCandidateDialog';

/** `canDrag` is false for a reporting / stage manager ("own" scope): they move a candidate one stage at a time with "Move to ..." (never by dragging past stages) and reject from the details window. */
interface Props { recruitmentId: number; canEdit: boolean; canApprove: boolean; canManageStages: boolean; canDrag?: boolean }

/** The Kanban board: a recruitment's stages as columns, its candidates as draggable cards. "own" (a stage manager) only sees and can only drag within the stages they manage. */
export function PipelineBoard({ recruitmentId, canEdit, canApprove, canManageStages, canDrag = true }: Props) {
  const board = usePipelineBoard(recruitmentId);
  const { moveCandidate, withdrawCandidate } = usePipelineMutations();
  const [withdrawing, setWithdrawing] = useState<Candidate | null>(null);
  const { removeStage } = useRecruitmentMutations();
  const [viewing, setViewing] = useState<number | null>(null);
  const [hiring, setHiring] = useState<{ candidate: Candidate; stageId: number } | null>(null);
  const [rejecting, setRejecting] = useState<RejectTarget | null>(null);
  const [stageForm, setStageForm] = useState<StageFormTarget>(null);
  const [deletingStage, setDeletingStage] = useState<RecruitmentStage | null>(null);
  const stageUsage = useStageUsage(deletingStage?.id ?? null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  if (board.isError) return <EmptyState title={(board.error as Error).message}><Button variant="link" onClick={() => void board.refetch()}>Retry</Button></EmptyState>;
  if (board.isPending || !board.data) return <PageLoader inline />;
  const { stages, candidates, all_stages: allStages } = board.data;
  // Next stage and Reject look at the whole pipeline: a stage manager may hand a candidate on to a stage someone else manages.
  const orderedStages = [...allStages].sort((first, second) => first.sequence - second.sequence);
  const stageOf = (id: number) => allStages.find((stage) => stage.id === id);
  const cancelledStage = orderedStages.find((stage) => stage.stage_type === 'cancelled');
  // The same rule drag-and-drop uses for whether a stage may be dropped into: "own" (a stage manager) may only move candidates into a stage they manage, out of hiring/rejecting which need the approve key.
  const droppableStage = (stage: RecruitmentStage) => (stage.stage_type === 'hired' || stage.stage_type === 'cancelled' ? canApprove : canEdit);
  const rows = candidates;
  const viewed = rows.find((row) => row.id === viewing);
  const nextStageFor = (candidate: Candidate) => {
    const index = orderedStages.findIndex((stage) => stage.id === candidate.stage_id);
    // "Cancelled" is a rejection with its own action, never "the next step".
    return index >= 0 ? orderedStages.slice(index + 1).find((stage) => stage.stage_type !== 'cancelled') : undefined;
  };

  const moveTo = (candidate: Candidate, destination: RecruitmentStage) => {
    if (destination.id === candidate.stage_id) return;
    if (destination.stage_type === 'hired') { setHiring({ candidate, stageId: destination.id }); return; }
    if (destination.stage_type === 'cancelled') { setRejecting({ candidate, stageId: destination.id }); return; }
    moveCandidate.mutate({ candidateId: candidate.id, body: { stage_id: destination.id, from_stage_id: candidate.stage_id } }, {
      onSuccess: () => toast.success(`"${candidate.name}" moved to ${destination.name}.`),
      onError: (error) => toast.error(error.message),
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || !canDrag) return;
    const candidate = candidates.find((row) => String(row.id) === String(active.id));
    const destination = stageOf(Number(over.id));
    if (!candidate || !destination) return;
    moveTo(candidate, destination);
  };

  const confirmHire = () => {
    if (!hiring) return;
    moveCandidate.mutate({ candidateId: hiring.candidate.id, body: { stage_id: hiring.stageId, from_stage_id: hiring.candidate.stage_id } }, {
      onSuccess: () => { toast.success(`"${hiring.candidate.name}" hired.`); setHiring(null); },
      onError: (error) => { toast.error(error.message); setHiring(null); },
    });
  };

  const confirmDeleteStage = () => {
    if (!deletingStage) return;
    removeStage.mutate(deletingStage.id, {
      onSuccess: () => { toast.success(`Stage "${deletingStage.name}" deleted.`); setDeletingStage(null); },
      onError: (error) => { toast.error(error.message); setDeletingStage(null); },
    });
  };
  return (
    <>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex h-[calc(100vh-260px)] gap-3 overflow-x-auto pb-2">
          {stages.map((stage) => {
            const draggableHere = canDrag && canEdit && stage.stage_type !== 'hired' && stage.stage_type !== 'cancelled';
            const droppableHere = canDrag && (stage.stage_type === 'hired' || stage.stage_type === 'cancelled' ? canApprove : canEdit);
            return (
              <PipelineColumn key={stage.id} stage={stage} candidates={candidates.filter((candidate) => candidate.stage_id === stage.id)}
                draggable={draggableHere} droppable={droppableHere} onCardClick={(candidate) => setViewing(candidate.id)}
                canManageStages={canManageStages} onEditStage={() => setStageForm({ mode: 'edit', stage })} onDeleteStage={() => setDeletingStage(stage)} />
            );
          })}
          {stages.length === 0 && <EmptyState title="No stages to show. Add stages to this recruitment first." />}
        </div>
      </DndContext>

      {viewed && (() => {
        const next = nextStageFor(viewed);
        const canMoveNext = canEdit && !!next && droppableStage(next);
        const finished = allStages.find((stage) => stage.id === viewed.stage_id)?.stage_type;
        const canReject = canEdit && canApprove && !!cancelledStage && finished !== 'cancelled' && finished !== 'hired';
        return (
          <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
            facts={factsFromColumns([CANDIDATE_PRIMARY_COLUMN, ...CANDIDATE_COLUMNS], viewed)}
            actions={[
              next && { label: `Move to ${next.name}`, disabled: !canMoveNext || moveCandidate.isPending, onClick: () => moveTo(viewed, next) },
              viewed.can.withdraw && { label: 'Withdraw', onClick: () => { setViewing(null); setWithdrawing(viewed); } },
              canReject && { label: 'Reject', variant: 'destructive' as const, onClick: () => { setViewing(null); setRejecting({ candidate: viewed, stageId: cancelledStage.id }); } },
            ]}>
            <p className="text-sm">
              <a href={viewed.resume_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">View resume</a>
              {viewed.cover_note && <span className="mt-1 block text-text-soft">{viewed.cover_note}</span>}
            </p>
          </RecordDetailDialog>
        );
      })()}

      <ActionDialog open={!!hiring} confirmLabel="Hire" busy={moveCandidate.isPending} onConfirm={confirmHire} onOpenChange={(open) => !open && setHiring(null)}
        message={hiring ? `Are you sure you want to hire "${hiring.candidate.name}"?` : ''} />
      <RejectCandidateDialog target={rejecting} onClose={() => setRejecting(null)} />
      <ActionDialog open={!!withdrawing} confirmLabel="Withdraw" busy={withdrawCandidate.isPending} onOpenChange={(open) => !open && setWithdrawing(null)}
        message={withdrawing ? `Mark "${withdrawing.name}" as withdrawn? They leave the board and any interview still scheduled for them is cancelled.` : ''}
        onConfirm={() => {
          if (!withdrawing) return;
          const { name } = withdrawing;
          withdrawCandidate.mutate(withdrawing.id, { onSuccess: () => { toast.success(`"${name}" marked as withdrawn.`); setWithdrawing(null); }, onError: (error) => { toast.error(error.message); setWithdrawing(null); } });
        }} />

      <StageFormDialog target={stageForm} onClose={() => setStageForm(null)} />
      <DeleteConfirmationDialog open={!!deletingStage} recordLabel={stageUsage.data?.record_label ?? deletingStage?.name ?? ''}
        loading={stageUsage.isPending} busy={removeStage.isPending} blocked={stageUsage.data?.blocked ?? []} related={stageUsage.data?.related ?? []}
        blockedHint={stageUsage.data?.blocked_hint} onConfirm={confirmDeleteStage} onOpenChange={(open) => !open && setDeletingStage(null)} />
    </>
  );
}
