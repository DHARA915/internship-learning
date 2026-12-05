import { P } from '../../constants/permissions.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { faqRepository as repo } from '../../repositories/employee/employee.faq.repository.js';
import { faqCategorySchema, faqSchema, faqTagSchema, type FaqQuery } from '../../validators/employee/employee.faq.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

/** Colours given to new tags in turn (Horilla-like soft tones). */
const TAG_COLORS = ['#806d8d', '#c9a227', '#5b8def', '#3fa37a', '#e0703c', '#b05c9e', '#4aa3b5', '#8a8f2e'];

const audit = (actor: Actor, action: string, targetType: string, id: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `employee.faq.${action}`, targetType, targetId: id, ip: actor.ip ?? null, details });

async function categoryOr404(id: number) {
  const c = await repo.findCategory(id);
  if (!c) throw AppError.notFound('FAQ category not found');
  return c;
}
async function faqOr404(id: number) {
  const f = await repo.findFaq(id);
  if (!f) throw AppError.notFound('FAQ not found');
  return f;
}

/** Validates an FAQ and checks its category and tags exist. */
async function parseFaq(body: unknown) {
  const input = faqSchema.parse(body);
  if (!(await repo.findCategory(input.category_id))) throw AppError.unprocessable('Please correct the highlighted fields', { category_id: 'Choose a category' });
  if ((await repo.missingTags(input.tag_ids)).length) throw AppError.unprocessable('Please correct the highlighted fields', { tag_ids: 'Some tags no longer exist' });
  return input;
}

/** Employee → Policies & Discipline → FAQ. Everyone with faq.view reads; create / edit / delete change categories, FAQs and tags. */
export const faqService = {
  categories(access: ResolvedAccess, search?: string) {
    accessService.require(access, P.faq.view);
    return repo.categories(search);
  },
  async category(access: ResolvedAccess, id: number) {
    accessService.require(access, P.faq.view);
    return categoryOr404(id);
  },
  async createCategory(actor: Actor, body: unknown) {
    accessService.require(actor.access, P.faq.create);
    const input = faqCategorySchema.parse(body);
    const id = await repo.createCategory({ ...input, created_by: actor.userId });
    await audit(actor, 'category_created', 'faq_category', id, { title: input.title });
    return categoryOr404(id);
  },
  async updateCategory(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, P.faq.edit);
    const before = await categoryOr404(id);
    const input = faqCategorySchema.parse(body);
    await repo.updateCategory(id, input);
    await audit(actor, 'category_updated', 'faq_category', id, { before: before.title, after: input.title });
    return categoryOr404(id);
  },
  /** Deletes the category and its FAQs. */
  async removeCategory(actor: Actor, id: number) {
    accessService.require(actor.access, P.faq.delete);
    const c = await categoryOr404(id);
    await repo.removeCategory(id);
    await audit(actor, 'category_deleted', 'faq_category', id, { title: c.title, faqs: c.faq_count });
    return { deleted: 1, faqs: c.faq_count };
  },

  /** FAQs of a category, or across every category when none is given. */
  async faqs(access: ResolvedAccess, q: FaqQuery & { categoryId?: number }) {
    accessService.require(access, P.faq.view);
    if (q.categoryId) await categoryOr404(q.categoryId);
    return repo.faqs({ categoryId: q.categoryId, search: q.search, tagIds: q.tag_ids });
  },
  async createFaq(actor: Actor, body: unknown) {
    accessService.require(actor.access, P.faq.create);
    const input = await parseFaq(body);
    const id = await repo.transaction(async (trx) => {
      const newId = await repo.createFaq({
        category_id: input.category_id, question: input.question, answer: input.answer, created_by: actor.userId, updated_by: actor.userId,
      }, trx);
      await repo.setTags(newId, input.tag_ids, trx);
      return newId;
    });
    await audit(actor, 'created', 'faq', id, { question: input.question });
    return faqOr404(id);
  },
  async updateFaq(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, P.faq.edit);
    const before = await faqOr404(id);
    const input = await parseFaq(body);
    await repo.transaction(async (trx) => {
      await repo.updateFaq(id, { category_id: input.category_id, question: input.question, answer: input.answer, updated_by: actor.userId }, trx);
      await repo.setTags(id, input.tag_ids, trx);
    });
    await audit(actor, 'updated', 'faq', id, { before: before.question, after: input.question });
    return faqOr404(id);
  },
  async removeFaq(actor: Actor, id: number) {
    accessService.require(actor.access, P.faq.delete);
    const f = await faqOr404(id);
    await repo.removeFaq(id);
    await audit(actor, 'deleted', 'faq', id, { question: f.question });
    return { deleted: 1 };
  },

  tags(access: ResolvedAccess) {
    accessService.require(access, P.faq.view);
    return repo.tags();
  },
  /** New tag from the FAQ form ("Create Tags"); colours rotate unless one is given. */
  async createTag(actor: Actor, body: unknown) {
    if (!accessService.can(actor.access, P.faq.create) && !accessService.can(actor.access, P.faq.edit)) throw AppError.forbidden();
    const input = faqTagSchema.parse(body);
    const color = input.color ?? TAG_COLORS[(await repo.tagCount()) % TAG_COLORS.length]!;
    const tag = await repo.createTag({ name: input.name, color });
    await audit(actor, 'tag_created', 'faq_tag', tag.id, { name: tag.name });
    return tag;
  },
};
