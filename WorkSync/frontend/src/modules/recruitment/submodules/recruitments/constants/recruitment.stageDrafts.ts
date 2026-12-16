import type { StageDraftValues } from '../schemas/recruitment.schema';
import type { RecruitmentFormOptions, RecruitmentStage, RecruitmentStageBody, RecruitmentStageDraftBody } from '../types/recruitment.types';

let lastUid = 0;
/** A key for a stage row while it is being edited (the stage may not exist in the database yet). Time-based, so a row kept in a draft can never share a key with a new one. */
export const newStageUid = () => { lastUid = Math.max(lastUid + 1, Date.now()); return lastUid; };

export const draftFromStage = (stage: RecruitmentStage): StageDraftValues => ({ uid: newStageUid(), id: stage.id, name: stage.name, stage_type: stage.stage_type, manager_ids: stage.manager_ids });
export const draftFromTemplate = (template: RecruitmentFormOptions['stage_templates'][number]): StageDraftValues => ({ uid: newStageUid(), name: template.name, stage_type: template.stage_type, manager_ids: [] });
export const draftFromBody = (body: RecruitmentStageBody, previous?: StageDraftValues): StageDraftValues => ({
  uid: previous?.uid ?? newStageUid(), ...(previous?.id ? { id: previous.id } : {}), name: body.name, stage_type: body.stage_type, manager_ids: body.manager_ids,
});

/** What the server receives: the list order is the stage order. */
export const stageBodiesOf = (drafts: StageDraftValues[]): RecruitmentStageDraftBody[] => drafts.map((draft) => ({
  ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), stage_type: draft.stage_type as RecruitmentStageBody['stage_type'], manager_ids: draft.manager_ids,
}));
