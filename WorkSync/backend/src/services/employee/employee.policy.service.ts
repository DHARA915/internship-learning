import path from 'node:path';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { POLICY_MAX_FILES } from '../../config/uploads.js';
import { AppError } from '../../utils/AppError.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { richTextToPlain, sanitizeRichText } from '../../utils/sanitizeHtml.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { policyRepository as repo } from '../../repositories/employee/employee.policy.repository.js';
import {
  isEmptyAudience, policySchema, type AudienceInput, type PolicyInput, type PolicyQuery,
} from '../../validators/employee/employee.policy.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

const audit = (actor: Actor, what: string, id: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `employee.policy.${what}`, targetType: 'policy', targetId: id, ip: actor.ip ?? null, details });

/** HR: may see drafts and every policy (anyone who can create, edit, publish or delete policies). */
const manages = (access: ResolvedAccess) =>
  [PERMISSION_KEYS.policy.create, PERMISSION_KEYS.policy.edit, PERMISSION_KEYS.policy.publish, PERMISSION_KEYS.policy.delete].some((permissionKey) => accessService.can(access, permissionKey));

const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);
const sameIds = (first: number[], second: number[]) => first.length === second.length && [...first].sort().join() === [...second].sort().join();
const sameAudience = (first: AudienceInput, second: AudienceInput) =>
  sameIds(first.employee_ids, second.employee_ids) && sameIds(first.department_ids, second.department_ids) && sameIds(first.job_position_ids, second.job_position_ids);

/** Validates the form, cleans the body, and checks every audience pick still exists. */
async function parse(body: unknown) {
  const input = policySchema.parse(body);
  const clean = sanitizeRichText(input.body);
  if (!richTextToPlain(clean)) throw invalid({ body: 'Body is required' });
  const [employees, departments, positions] = await Promise.all([
    repo.missing('employees', input.employee_ids), repo.missing('departments', input.department_ids), repo.missing('job_positions', input.job_position_ids),
  ]);
  const errors: Record<string, string> = {};
  if (employees.length) errors.employee_ids = 'Some chosen employees are no longer active';
  if (departments.length) errors.department_ids = 'Some chosen departments no longer exist';
  if (positions.length) errors.job_position_ids = 'Some chosen job positions no longer exist';
  if (Object.keys(errors).length) throw invalid(errors);
  return { ...input, body: clean };
}

async function findOr404(id: number) {
  const policy = await repo.findById(id);
  if (!policy) throw AppError.notFound('Policy not found');
  return policy;
}

/** Employee → Policies & Discipline → Policies. Drafts and audiences are HR-only; employees read what is addressed to them. */
export const policyService = {
  /** Whether the viewer manages policies (create/edit/publish/delete), so they see drafts and every audience. */
  manages,

  /** Lists policies: HR sees everything (drafts included), an employee only what is published and addressed to them. */
  list(access: ResolvedAccess, queryBuilder: PolicyQuery) {
    accessService.require(access, PERMISSION_KEYS.policy.view);
    return repo.list({ search: queryBuilder.search, readerId: access.employeeId, manage: manages(access) });
  },

  /** One policy with its files; HR also gets the audience. Hidden policies answer 404, like missing ones. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, PERMISSION_KEYS.policy.view);
    const manage = manages(access);
    const policy = await findOr404(id);
    if (!manage && !(await repo.isVisibleTo(id, access.employeeId))) throw AppError.notFound('Policy not found');
    const [attachments, audience] = await Promise.all([repo.attachments(id), manage ? repo.audience(id) : null]);
    return { ...policy, attachments, ...(audience && { audience }) };
  },

  /** Creates a policy and its audience; publishing at create time needs the publish permission. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.policy.create);
    const input = await parse(body);
    const publish = input.is_published ?? false;
    if (publish) accessService.require(actor.access, PERMISSION_KEYS.policy.publish);
    const id = await repo.transaction(async (trx) => {
      const newId = await repo.create({
        title: input.title, body: input.body, is_visible_to_all: input.is_visible_to_all, is_published: publish,
        published_at: publish ? trx.fn.now() : null, created_by: actor.userId, updated_by: actor.userId,
      }, trx);
      await repo.setAudience(newId, input, trx);
      return newId;
    });
    await audit(actor, 'created', id, { title: input.title, published: publish });
    return this.get(actor.access, id);
  },

  /** Title, body and audience. Changing who sees a published policy needs the publish permission. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.policy.edit);
    const before = await findOr404(id);
    const input: PolicyInput = await parse(body);
    if (before.is_published && !accessService.can(actor.access, PERMISSION_KEYS.policy.publish)) {
      const audienceChanged = before.is_visible_to_all !== input.is_visible_to_all || !sameAudience(await repo.audienceIds(id), input);
      if (audienceChanged) throw AppError.forbidden("Only HR Manager can change who sees a published policy");
    }
    await repo.transaction(async (trx) => {
      await repo.update(id, { title: input.title, body: input.body, is_visible_to_all: input.is_visible_to_all, updated_by: actor.userId }, trx);
      await repo.setAudience(id, input, trx);
    });
    await audit(actor, 'updated', id, { before: before.title, after: input.title });
    return this.get(actor.access, id);
  },

  /** Publishes or unpublishes a policy; refuses to publish one with no audience chosen. */
  async setPublished(actor: Actor, id: number, published: boolean) {
    accessService.require(actor.access, PERMISSION_KEYS.policy.publish);
    const policy = await findOr404(id);
    if (published && !policy.is_visible_to_all && isEmptyAudience(await repo.audienceIds(id))) {
      throw invalid({ employee_ids: 'Choose who sees this policy before publishing it' });
    }
    if (policy.is_published !== published) {
      await repo.update(id, { is_published: published, ...(published && { published_at: new Date() }), updated_by: actor.userId });
      await audit(actor, published ? 'published' : 'unpublished', id, { title: policy.title });
    }
    return this.get(actor.access, id);
  },

  /** What deleting this policy would affect, for the delete-confirmation dialog: its attachments and audience, all removed with it. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, PERMISSION_KEYS.policy.delete);
    const policy = await findOr404(id);
    const [attachments, audience] = await Promise.all([repo.attachments(id), repo.audience(id)]);
    const audienceCount = audience.employees.length + audience.departments.length + audience.job_positions.length;
    return {
      record_label: policy.title,
      blocked: [],
      related: [
        { key: 'attachments', label: 'Attachments', count: attachments.length, items: attachments.map((attachment) => ({ label: attachment.file_name })) },
        { key: 'audience', label: 'Audience', count: audienceCount },
      ],
    };
  },

  /** Deletes a policy and its attachments. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, PERMISSION_KEYS.policy.delete);
    const policy = await findOr404(id);
    const files = await repo.remove(id);
    if (files === undefined) throw AppError.notFound('Policy not found');
    files.forEach(removeUpload);
    await audit(actor, 'deleted', id, { title: policy.title });
    return { deleted: 1 };
  },

  /** Adds attachments to a policy, refusing past the per-policy file limit. */
  async addAttachments(actor: Actor, id: number, files: Express.Multer.File[]) {
    const drop = () => files.forEach((file) => discardUpload(file));
    try {
      accessService.require(actor.access, PERMISSION_KEYS.policy.edit);
      await findOr404(id);
      if ((await repo.countAttachments(id)) + files.length > POLICY_MAX_FILES) {
        throw invalid({ files: `A policy can have at most ${POLICY_MAX_FILES} files` });
      }
    } catch (err) {
      drop();
      throw err;
    }
    const saved = await repo.addAttachments(files.map((file) => ({
      policy_id: id, file_url: `/uploads/policies/${path.basename(file.path)}`,
      file_name: file.originalname.slice(0, 255), mime_type: file.mimetype, size_bytes: file.size,
    })));
    await audit(actor, 'attachments_added', id, { files: saved.map((policyAttachment) => policyAttachment.file_name) });
    return saved;
  },

  /** Removes one attachment from a policy. */
  async removeAttachment(actor: Actor, id: number, attachmentId: number) {
    accessService.require(actor.access, PERMISSION_KEYS.policy.edit);
    const url = await repo.removeAttachment(id, attachmentId);
    if (url === undefined) throw AppError.notFound('File not found');
    removeUpload(url);
    await audit(actor, 'attachment_removed', id, { attachmentId });
    return { deleted: 1 };
  },

  /** How many active employees an audience reaches, with their names (for the form's preview line). */
  previewAudience(access: ResolvedAccess, audience: AudienceInput) {
    if (!accessService.can(access, PERMISSION_KEYS.policy.create) && !accessService.can(access, PERMISSION_KEYS.policy.edit)) throw AppError.forbidden();
    return repo.previewAudience(audience);
  },

  /** /uploads/policies/… files: only to users who may read that policy. */
  async requireFileAccess(access: ResolvedAccess, fileUrl: string) {
    const policyId = await repo.attachmentPolicy(fileUrl);
    if (policyId === undefined) throw AppError.notFound();
    accessService.require(access, PERMISSION_KEYS.policy.view);
    if (!manages(access) && !(await repo.isVisibleTo(policyId, access.employeeId))) throw AppError.notFound();
  },
};
