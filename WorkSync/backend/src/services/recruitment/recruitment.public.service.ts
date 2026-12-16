import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { discardUpload } from '../../utils/removeUpload.js';
import { formatDay, today } from '../../utils/date.js';
import { sanitizeRichText } from '../../utils/sanitizeHtml.js';
import { publicOpeningRepository as repo } from '../../repositories/recruitment/recruitment.public.repository.js';
import { candidateRepository } from '../../repositories/recruitment/recruitment.candidate.repository.js';
import { publicApplySchema, type PublicOpeningQuery } from '../../validators/recruitment/recruitment.public.validator.js';
import { invalid } from '../shared/service.helpers.js';
import { auditSystem, recruitmentChanged } from './recruitment.shared.js';

const OPENING_NOT_FOUND = 'This opening is no longer accepting applications. Reload the page to see the current ones.';

/** Multipart form: `data` (JSON) and the resume file. */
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

/** The recruitment must still be open for applications, under its job's own `start_date` / `closing_date` window. */
function checkWindow(recruitment: { start_date: string | null; open_job_closing_date: string | null }) {
  const now = today();
  if (recruitment.start_date && now < recruitment.start_date) {
    throw AppError.conflict(`Applications for this opening don't open until ${formatDay(recruitment.start_date)}.`);
  }
  if (recruitment.open_job_closing_date && now > recruitment.open_job_closing_date) {
    throw AppError.conflict(`Applications for this opening closed on ${formatDay(recruitment.open_job_closing_date)}.`);
  }
}

/**
 * Recruitment → Open Recruitments: the public careers page. No login, no permission check — anyone may list the open,
 * published openings and apply to one. An application becomes an ordinary `candidates` row (source "Company Careers
 * Page", `created_by` null) managed from there on through the existing Candidates page and Pipeline board; there is
 * no separate review queue or authenticated screen for it.
 */
/**
 * The description reaches the page as HTML. New ones were cleaned when saved, but older ones were typed as plain text (and the recruitment's own description
 * still is), so every opening is cleaned again on the way out: the public page never receives a script or an event handler.
 */
const cleaned = <T extends { description: string | null }>(opening: T): T => ({ ...opening, description: opening.description ? sanitizeRichText(opening.description) : null });

export const publicOpeningService = {
  async list(query: PublicOpeningQuery) {
    const { rows, total } = await repo.list(query);
    return { data: rows.map(cleaned), total, page: query.page, per_page: query.per_page };
  },

  async get(id: number) {
    const opening = await repo.findById(id);
    if (!opening) throw AppError.notFound(OPENING_NOT_FOUND);
    return cleaned(opening);
  },

  /** Submits an application for one opening, straight into `candidates` at its initial stage. */
  async apply(recruitmentId: number, { data, file }: FormBody) {
    try {
      const input = publicApplySchema.parse(parse(data));
      const recruitment = await candidateRepository.recruitment(recruitmentId);
      if (!recruitment || recruitment.status !== 'open' || !recruitment.open_job_is_published) throw AppError.notFound(OPENING_NOT_FOUND);
      checkWindow(recruitment);
      const stage = await candidateRepository.initialStage(recruitmentId);
      if (!stage) throw AppError.conflict('This opening is not ready to accept applications yet. Please try again later.');
      if (await candidateRepository.emailTaken(recruitmentId, input.email)) {
        throw invalid({ email: 'You have already applied to this opening with this email address.' });
      }
      if (!file) throw AppError.unprocessable('Attach the resume', { resume: 'Attach the resume' });
      const sourceId = await repo.careersSourceId();
      if (!sourceId) throw AppError.conflict('Applications are temporarily unavailable. Please try again later or contact HR directly.');
      const { name, email, phone, cover_note, gender, dob, portfolio_url, address, city, state, country, zip, referral_name } = input;
      const id = await candidateRepository.create({
        recruitment_id: recruitmentId, stage_id: stage.id, name, email, phone, source_id: sourceId, resume_url: fileUrl(file), cover_note,
        gender, dob, portfolio_url, address, city, state, country, zip, referred_by: null, applied_via: 'public', referral_name,
      }, null);
      await auditSystem('candidate', 'apply', id, { name, recruitment_id: recruitmentId });
      recruitmentChanged();
      return { id };
    } catch (err) {
      dropFile(file);
      throw err;
    }
  },
};
