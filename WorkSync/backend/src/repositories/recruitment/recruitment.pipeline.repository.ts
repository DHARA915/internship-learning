import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';

export interface MoveableCandidate { id: number; recruitment_id: number; stage_id: number; status: string }
export interface PipelineRecruitment { id: number; title: string; open_job_title: string }

/** Recruitment → Pipeline board: moving a candidate between stages (reads stages and candidates through the Recruitments and Candidates repositories, which already own that scoping). */
export const pipelineRepository = {
  /** Open recruitments the viewer has a board for: every one with "all" scope; with "own" only those they manage or that have a stage they manage. */
  async recruitmentsForViewer(ctx: ScopeCtx): Promise<PipelineRecruitment[]> {
    const query = db('recruitments as r').join('open_jobs as j', 'j.id', 'r.open_job_id').where('r.status', 'open').where('j.is_published', true).select('r.id', 'r.title', 'j.title as open_job_title');
    if (ctx.scope === 'own') {
      const employeeId = ctx.employeeId ?? -1;
      query.where((builder) => builder
        .whereExists(db('recruitment_stages as rs').join('stage_managers as sm', 'sm.stage_id', 'rs.id').whereRaw('rs.recruitment_id = r.id').andWhere('sm.employee_id', employeeId))
        .orWhereExists(db('recruitment_managers as rm').whereRaw('rm.recruitment_id = r.id').andWhere('rm.employee_id', employeeId)));
    }
    return query.orderBy('r.created_at', 'desc');
  },

  /**
   * Marks a candidate's application withdrawn (the stage stays where it was) and cancels the interviews still scheduled for them, so the panel's time is free again.
   * The row is locked first and compared with what the caller validated against: if someone moved or closed the candidate in between, nothing changes.
   */
  async withdrawCandidate(candidateId: number, expected: { stage_id: number; status: string }): Promise<{ withdrawn: true } | { withdrawn: false; status: string; stage_id: number }> {
    return db.transaction(async (trx) => {
      const locked = await trx('candidates').where({ id: candidateId }).forUpdate().first('stage_id', 'status');
      if (!locked) return { withdrawn: false as const, status: 'withdrawn', stage_id: expected.stage_id };
      if (locked.stage_id !== expected.stage_id || locked.status !== expected.status) return { withdrawn: false as const, status: locked.status as string, stage_id: locked.stage_id as number };
      await trx('candidates').where({ id: candidateId }).update({ status: 'withdrawn', updated_at: trx.fn.now() });
      await trx('interviews').where({ candidate_id: candidateId, status: 'scheduled' }).update({ status: 'cancelled', updated_at: trx.fn.now() });
      return { withdrawn: true as const };
    });
  },

  /**
   * Rejects a candidate in the stage they are in, for a pipeline with no "Cancelled" stage to move them into. The row is locked first and compared with what the
   * caller validated against: if someone moved or closed the candidate in between, nothing changes.
   */
  async rejectCandidate(candidateId: number, rejectionReasonId: number, expected: { stage_id: number; status: string }): Promise<{ rejected: true } | { rejected: false; status: string }> {
    return db.transaction(async (trx) => {
      const locked = await trx('candidates').where({ id: candidateId }).forUpdate().first('stage_id', 'status');
      if (!locked) return { rejected: false as const, status: 'withdrawn' };
      if (locked.stage_id !== expected.stage_id || locked.status !== expected.status) return { rejected: false as const, status: locked.status as string };
      await trx('candidates').where({ id: candidateId }).update({ status: 'rejected', rejection_reason_id: rejectionReasonId, updated_at: trx.fn.now() });
      return { rejected: true as const };
    });
  },

  async candidateForMove(id: number): Promise<MoveableCandidate | undefined> {
    return db('candidates').where({ id }).first('id', 'recruitment_id', 'stage_id', 'status');
  },

  /**
   * Moves a candidate to a new stage and records it in their stage history, in one transaction. The candidate's row is locked first and compared with what the
   * caller validated against (`expected`): if someone else moved or finished them in between, nothing changes and the candidate's current stage is returned instead.
   * `fields` carries the status change a terminal stage (Hired/Cancelled) makes.
   */
  async moveCandidate(
    candidateId: number, stageId: number, userId: number, expected: { stage_id: number; status: string },
    fields: { status?: string; hired_at?: Date; rejection_reason_id?: number | null },
  ): Promise<{ moved: true } | { moved: false; stage_id: number }> {
    return db.transaction(async (trx) => {
      const locked = await trx('candidates').where({ id: candidateId }).forUpdate().first('stage_id', 'status');
      if (!locked) return { moved: false as const, stage_id: expected.stage_id };
      if (locked.stage_id !== expected.stage_id || locked.status !== expected.status) return { moved: false as const, stage_id: locked.stage_id };
      await trx('candidates').where({ id: candidateId }).update({ stage_id: stageId, ...fields, updated_at: trx.fn.now() });
      await trx('candidate_stage_history').insert({ candidate_id: candidateId, stage_id: stageId, moved_by: userId });
      return { moved: true as const };
    });
  },
};
