import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';

export interface MoveableCandidate { id: number; recruitment_id: number; stage_id: number; status: string }
export interface PipelineRecruitment { id: number; title: string; open_job_title: string }

/** Recruitment → Pipeline board: moving a candidate between stages (reads stages and candidates through the Recruitments and Candidates repositories, which already own that scoping). */
export const pipelineRepository = {
  /** Open recruitments the viewer has a board for: every one with "all" scope, only those with a stage they manage with "own". */
  async recruitmentsForViewer(ctx: ScopeCtx): Promise<PipelineRecruitment[]> {
    const query = db('recruitments as r').join('open_jobs as j', 'j.id', 'r.open_job_id').where('r.status', 'open').select('r.id', 'r.title', 'j.title as open_job_title');
    if (ctx.scope === 'own') {
      query.whereExists(
        db('recruitment_stages as rs').join('stage_managers as sm', 'sm.stage_id', 'rs.id')
          .whereRaw('rs.recruitment_id = r.id').andWhere('sm.employee_id', ctx.employeeId ?? -1),
      );
    }
    return query.orderBy('r.created_at', 'desc');
  },

  async candidateForMove(id: number): Promise<MoveableCandidate | undefined> {
    return db('candidates').where({ id }).first('id', 'recruitment_id', 'stage_id', 'status');
  },

  /** Moves a candidate to a new stage and records it in their stage history, in one transaction. `fields` carries the status change a terminal stage (Hired/Cancelled) makes. */
  async moveCandidate(candidateId: number, stageId: number, userId: number, fields: { status?: string; hired_at?: Date; rejection_reason_id?: number | null }): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('candidates').where({ id: candidateId }).update({ stage_id: stageId, ...fields, updated_at: trx.fn.now() });
      await trx('candidate_stage_history').insert({ candidate_id: candidateId, stage_id: stageId, moved_by: userId });
    });
  },
};
