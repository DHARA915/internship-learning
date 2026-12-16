import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { openJobRepository as repo } from '../../repositories/recruitment/recruitment.openJob.repository.js';
import { recruitmentRepository } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import { openJobPublishSchema, openJobSchema, type OpenJobQuery } from '../../validators/recruitment/recruitment.openJob.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, auditSystem, recruitmentChanged } from './recruitment.shared.js';

const keys = PERMISSION_KEYS.openJob;

async function findOr404(id: number) {
  const job = await repo.findById(id);
  if (!job) throw AppError.notFound('This job no longer exists. Reload the list to see the current jobs.');
  return job;
}

const today = () => new Date().toISOString().slice(0, 10);

/** A newly chosen closing date can never be in the past; a date already on the job (set before today) is left as it is until someone picks a different one. */
function checkClosingDate(closingDate: string, previousClosingDate?: string | null) {
  if (closingDate === previousClosingDate) return;
  if (closingDate < today()) throw invalid({ closing_date: `Choose a closing date that is today or later; ${closingDate} has already passed.` });
}

/** The chosen department and job position must still exist (someone may have removed them while the form was open). */
async function checkReferences(departmentId: number | null, jobPositionId: number | null) {
  const errors: Record<string, string> = {};
  if (departmentId !== null && !(await repo.departmentExists(departmentId))) errors.department_id = 'This department no longer exists. Choose another one.';
  if (jobPositionId !== null && !(await repo.jobPositionExists(jobPositionId))) errors.job_position_id = 'This job position no longer exists. Choose another one.';
  if (Object.keys(errors).length) throw invalid(errors);
}

/** Recruitment → Open Jobs: the vacancies, before a recruitment (hiring drive) is opened for one. HR executive creates, edits and publishes; HR manager and Admin also delete. */
export const openJobService = {
  /** Lists open jobs (vacancies). */
  async list(access: ResolvedAccess, query: OpenJobQuery) {
    accessService.require(access, keys.view);
    const { rows, total } = await repo.list(query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  /** One open job by id. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return findOr404(id);
  },

  /** Creates an open job, assigning its next `JOB-0001` code. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = openJobSchema.parse(body);
    checkClosingDate(input.closing_date);
    await checkReferences(input.department_id, input.job_position_id);
    const code = await repo.nextCode();
    const id = await repo.create({ ...input, code }, actor.userId);
    await audit(actor, 'open_job', 'create', id, { title: input.title, code });
    recruitmentChanged();
    return findOr404(id);
  },

  /** Updates a job's details and status; the job owns the lifecycle: moving it off "open" unpublishes it and closes its recruitment, opening it again reopens that recruitment. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const current = await findOr404(id);
    const input = openJobSchema.parse(body);
    checkClosingDate(input.closing_date, current.closing_date);
    await checkReferences(input.department_id, input.job_position_id);
    const unpublish = current.is_published && input.status !== 'open';
    await repo.update(id, input, unpublish);
    if (input.status !== 'open') {
      const closedRecruitmentIds = await recruitmentRepository.closeOpenForJob(id);
      for (const recruitmentId of closedRecruitmentIds) await audit(actor, 'recruitment', 'auto_close', recruitmentId, { reason: `its job moved to ${input.status}` });
    } else if (current.status !== 'open') {
      const reopenedRecruitmentIds = await recruitmentRepository.reopenForJob(id);
      for (const recruitmentId of reopenedRecruitmentIds) await audit(actor, 'recruitment', 'auto_reopen', recruitmentId, { reason: 'its job was opened again' });
    }
    await audit(actor, 'open_job', 'update', id, { title: input.title, status: input.status });
    recruitmentChanged();
    return findOr404(id);
  },

  /** Puts the job on, or takes it off, the careers page. Publishing is only possible while the job is open (a closed or draft job has nothing to show). */
  async setPublished(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.publish);
    const job = await findOr404(id);
    const input = openJobPublishSchema.parse(body);
    if (input.is_published && job.status !== 'open') throw AppError.conflict(`"${job.title}" is ${job.status === 'draft' ? 'still a draft' : 'closed'}, so it can't be published. Open it first.`);
    await repo.setPublished(id, input.is_published);
    await audit(actor, 'open_job', input.is_published ? 'publish' : 'unpublish', id, { title: job.title });
    recruitmentChanged();
    return findOr404(id);
  },

  /** Deletes an open job. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const job = await findOr404(id);
    await repo.remove(id);
    await audit(actor, 'open_job', 'delete', id, { title: job.title, code: job.code });
    recruitmentChanged();
    return { id };
  },

  /** The auto-close job: every Open job whose closing date has passed is closed (taken off the careers page), which also closes its own still-open recruitment. */
  async closeExpired(): Promise<number> {
    const due = await repo.dueToClose(today());
    for (const job of due) {
      await repo.closeExpired(job.id);
      const closedRecruitmentIds = await recruitmentRepository.closeOpenForJob(job.id);
      await auditSystem('open_job', 'auto_close', job.id, { title: job.title });
      for (const recruitmentId of closedRecruitmentIds) await auditSystem('recruitment', 'auto_close', recruitmentId, { reason: 'its job\'s closing date passed' });
    }
    if (due.length) recruitmentChanged();
    return due.length;
  },
};
