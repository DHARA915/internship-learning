import path from 'node:path';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { formatDay, today } from '../../utils/date.js';
import { accessService } from '../access/access.service.js';
import { candidateRepository as repo } from '../../repositories/recruitment/recruitment.candidate.repository.js';
import { recruitmentSourceRepository } from '../../repositories/recruitment/recruitment.config.repository.js';
import {
  candidateCreateSchema, candidateNoteSchema, candidateSkillZoneSchema, candidateUpdateSchema,
  type CandidateQuery,
} from '../../validators/recruitment/recruitment.candidate.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';
import { mayEditCandidate, readOnlyReason, withCan } from './recruitment.candidate.rules.js';
import { withNextSteps } from './recruitment.candidate.steps.js';

const keys = PERMISSION_KEYS.candidate;

/** A candidate can only be added while today falls inside the recruitment's own application window (its start date) and before its job's closing date — either left open means no limit there. */
function checkApplicationWindow(recruitment: { start_date: string | null; open_job_closing_date: string | null }) {
  const now = today();
  if (recruitment.start_date && now < recruitment.start_date) {
    throw AppError.conflict(`Applications for this recruitment don't open until ${formatDay(recruitment.start_date)}.`);
  }
  if (recruitment.open_job_closing_date && now > recruitment.open_job_closing_date) {
    throw AppError.conflict(`Applications for this recruitment closed on ${formatDay(recruitment.open_job_closing_date)}.`);
  }
}
const NOT_FOUND = 'This candidate no longer exists. Reload the list to see the current ones.';

/** Multipart form: `data` (JSON) and a resume file (required on create; kept as-is on edit when no new file is sent). */
type FormBody = { data?: unknown; file?: Express.Multer.File };

const fileUrl = (file: Express.Multer.File) => `/uploads/candidate-resumes/${path.basename(file.path)}`;
const dropFile = (file?: Express.Multer.File) => file && discardUpload(file);

function parse(data: unknown) {
  let body = data;
  if (typeof data === 'string') {
    try { body = JSON.parse(data); } catch { throw AppError.badRequest('Invalid form data'); }
  }
  return body;
}

async function findOr404(ctx: Parameters<typeof repo.findById>[1], id: number) {
  const candidate = await repo.findById(id, ctx);
  if (!candidate) throw AppError.notFound(NOT_FOUND);
  return candidate;
}

/** Recruitment → Candidates: a person who applied for one recruitment. "own" (reporting manager) sees only candidates in the stages they manage; create/edit/delete are HR only. */
export const candidateService = {
  /** Lists every candidate (HR: the careers page's and the manual ones), scoped to the stages and recruitments the viewer manages when their view scope is "own". */
  async list(access: ResolvedAccess, query: CandidateQuery, userId: number | null = null) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: await withNextSteps(access, ctx.employeeId, rows.map(withCan(access, userId))), total, page: query.page, per_page: query.per_page };
  },

  /** The Recruitment and Source choices for the Candidates filter, limited to the viewer's own candidates. */
  async filterOptions(access: ResolvedAccess) {
    return repo.filterOptions(accessService.require(access, keys.view));
  },

  /** One candidate by id, within the viewer's scope. */
  async get(access: ResolvedAccess, id: number, userId: number | null = null) {
    const ctx = accessService.require(access, keys.view);
    const [candidate] = await withNextSteps(access, ctx.employeeId, [withCan(access, userId)(await findOr404(ctx, id))]);
    return candidate!;
  },

  /** Adds a candidate to an open recruitment's initial stage; requires a resume and a unique email per recruitment. */
  async create(actor: Actor, { data, file }: FormBody) {
    try {
      accessService.require(actor.access, keys.create);
      const input = candidateCreateSchema.parse(parse(data));
      const recruitment = await repo.recruitment(input.recruitment_id);
      if (!recruitment) throw invalid({ recruitment_id: 'This recruitment no longer exists. Choose another one.' });
      if (recruitment.status !== 'open') throw AppError.conflict('Candidates can only be added to a recruitment that is open.');
      if (!recruitment.open_job_is_published) throw AppError.conflict('This recruitment\'s job is not published, so it is not accepting candidates. Publish the job first.');
      checkApplicationWindow(recruitment);
      const stage = await repo.initialStage(input.recruitment_id);
      if (!stage) throw AppError.conflict('This recruitment has no "Initial" stage yet. Add one before adding candidates.');
      if (await repo.emailTaken(input.recruitment_id, input.email)) {
        throw invalid({ email: 'A candidate with this email has already applied for this recruitment.' });
      }
      if (!file) throw AppError.unprocessable('Attach the resume', { resume: 'Attach the resume' });
      if (input.referred_by && !(await repo.activeEmployeeExists(input.referred_by))) {
        throw invalid({ referred_by: 'Choose an active employee' });
      }
      if (!(await recruitmentSourceRepository.findById(input.source_id))) {
        throw invalid({ source_id: 'This source no longer exists. Choose another one.' });
      }
      const { recruitment_id, name, email, phone, source_id, cover_note, gender, dob, portfolio_url, address, city, state, country, zip, referred_by } = input;
      const id = await repo.create({
        recruitment_id, stage_id: stage.id, name, email, phone, source_id, resume_url: fileUrl(file), cover_note,
        gender, dob, portfolio_url, address, city, state, country, zip, referred_by, applied_via: 'manual', referral_name: null,
      }, actor.userId);
      await audit(actor, 'candidate', 'create', id, { name, recruitment_id });
      recruitmentChanged();
      return withCan(actor.access, actor.userId)(await findOr404(undefined, id));
    } catch (err) {
      dropFile(file);
      throw err;
    }
  },

  /** Updates a candidate's details and status; replaces the resume file when a new one is sent, stamps `hired_at` on first becoming hired. */
  async update(actor: Actor, id: number, { data, file }: FormBody) {
    try {
      const ctx = accessService.require(actor.access, keys.edit);
      const before = await findOr404(ctx, id);
      if (!mayEditCandidate(actor.access, before, actor.userId)) throw AppError.forbidden(readOnlyReason(before));
      const input = candidateUpdateSchema.parse(parse(data));
      if (await repo.emailTaken(before.recruitment_id, input.email, id)) {
        throw invalid({ email: 'A candidate with this email has already applied for this recruitment.' });
      }
      if (input.referred_by && !(await repo.activeEmployeeExists(input.referred_by))) {
        throw invalid({ referred_by: 'Choose an active employee' });
      }
      if (!(await recruitmentSourceRepository.findById(input.source_id))) {
        throw invalid({ source_id: 'This source no longer exists. Choose another one.' });
      }
      const wasHired = before.status === 'hired';
      const nowHired = input.status === 'hired';
      const { name, email, phone, source_id, cover_note, status, rejection_reason_id, gender, dob, portfolio_url, address, city, state, country, zip, referred_by } = input;
      await repo.update(id, {
        name, email, phone, source_id, cover_note, status, rejection_reason_id, gender, dob, portfolio_url, address, city, state, country, zip, referred_by,
        ...(nowHired && !wasHired ? { hired_at: new Date() } : {}),
      }, file ? fileUrl(file) : null);
      if (file) removeUpload(before.resume_url);
      await audit(actor, 'candidate', 'update', id, { name: input.name, status: input.status });
      recruitmentChanged();
      return withCan(actor.access, actor.userId)(await findOr404(ctx, id));
    } catch (err) {
      dropFile(file);
      throw err;
    }
  },

  /** What deleting this candidate would affect, for the delete-confirmation dialog: its notes and skill-zone entries, both removed along with it. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const candidate = await findOr404(ctx, id);
    const usage = await repo.usage(id);
    return {
      record_label: candidate.name,
      blocked: [],
      related: [
        { key: 'notes', label: 'Notes', count: usage.noteCount, items: usage.notes.map((note) => ({ label: note.description })) },
        { key: 'skill_zones', label: 'Skill Zones', count: usage.skillZones.length, items: usage.skillZones.map((skillZone) => ({ label: skillZone.name })) },
      ],
    };
  },

  /** Deletes a candidate and its resume file. */
  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const candidate = await findOr404(ctx, id);
    await repo.remove(id);
    removeUpload(candidate.resume_url);
    await audit(actor, 'candidate', 'delete', id, { name: candidate.name });
    recruitmentChanged();
    return { id };
  },

  /** /uploads/candidate-resumes/… files: only to users whose view scope reaches this candidate. */
  async requireFileAccess(access: ResolvedAccess, url: string) {
    const id = await repo.resumeOwner(url);
    if (id === undefined) throw AppError.notFound();
    await findOr404(accessService.require(access, keys.view), id);
  },

  // --- Notes ---

  /** Lists a candidate's internal notes. */
  async listNotes(access: ResolvedAccess, candidateId: number) {
    const ctx = accessService.require(access, keys.view);
    await findOr404(ctx, candidateId);
    return repo.listNotes(candidateId);
  },

  /** Adds an internal note to a candidate. */
  async addNote(actor: Actor, candidateId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(ctx, candidateId);
    const input = candidateNoteSchema.parse(body);
    const id = await repo.addNote(candidateId, input.description, actor.userId);
    await audit(actor, 'candidate_note', 'create', id, { candidate_id: candidateId });
    return repo.listNotes(candidateId);
  },

  /** Deletes a note. */
  async removeNote(actor: Actor, id: number) {
    accessService.require(actor.access, keys.edit);
    const note = await repo.findNote(id);
    if (!note) throw AppError.notFound('This note no longer exists.');
    await repo.removeNote(id);
    await audit(actor, 'candidate_note', 'delete', id, { candidate_id: note.candidate_id });
    return repo.listNotes(note.candidate_id);
  },

  // --- Skill zones ---

  /** Lists the skill zones (talent pools) a candidate has been added to. */
  async listSkillZones(access: ResolvedAccess, candidateId: number) {
    const ctx = accessService.require(access, keys.view);
    await findOr404(ctx, candidateId);
    return repo.listSkillZones(candidateId);
  },

  /** Adds a candidate to a skill zone with a reason, for later roles. */
  async addSkillZone(actor: Actor, candidateId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(ctx, candidateId);
    const input = candidateSkillZoneSchema.parse(body);
    if (!(await repo.skillZoneExists(input.skill_zone_id))) throw invalid({ skill_zone_id: 'This skill zone no longer exists. Choose another one.' });
    const id = await repo.addSkillZone(candidateId, input.skill_zone_id, input.reason, actor.userId);
    await audit(actor, 'candidate_skill_zone', 'create', id, { candidate_id: candidateId, skill_zone_id: input.skill_zone_id });
    return repo.listSkillZones(candidateId);
  },

  /** Removes a candidate from a skill zone. */
  async removeSkillZone(actor: Actor, id: number) {
    accessService.require(actor.access, keys.edit);
    const entry = await repo.findSkillZoneEntry(id);
    if (!entry) throw AppError.notFound('This skill zone entry no longer exists.');
    await repo.removeSkillZone(id);
    await audit(actor, 'candidate_skill_zone', 'delete', id, { candidate_id: entry.candidate_id });
    return repo.listSkillZones(entry.candidate_id);
  },
};
