import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { faqRepository as repo } from '../../repositories/employee/employee.faq.repository.js';
import { faqCategorySchema, faqLoadSchema, faqSchema, faqTagSchema, type FaqQuery, type FaqTagQuery } from '../../validators/employee/employee.faq.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

/** Colours given to new tags in turn (Horilla-like soft tones). */
const TAG_COLORS = ['#806d8d', '#c9a227', '#5b8def', '#3fa37a', '#e0703c', '#b05c9e', '#4aa3b5', '#8a8f2e'];

const audit = (actor: Actor, action: string, targetType: string, id: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `employee.faq.${action}`, targetType, targetId: id, ip: actor.ip ?? null, details });

async function categoryOr404(id: number) {
  const faqCategory = await repo.findCategory(id);
  if (!faqCategory) throw AppError.notFound('FAQ category not found');
  return faqCategory;
}
async function faqOr404(id: number) {
  const faq = await repo.findFaq(id);
  if (!faq) throw AppError.notFound('FAQ not found');
  return faq;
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
  /** Lists FAQ categories, optionally filtered by search text. */
  categories(access: ResolvedAccess, search?: string) {
    accessService.require(access, PERMISSION_KEYS.faq.view);
    return repo.categories(search);
  },
  /** Fetches one FAQ category by id, 404 if missing. */
  async category(access: ResolvedAccess, id: number) {
    accessService.require(access, PERMISSION_KEYS.faq.view);
    return categoryOr404(id);
  },
  /** Creates an FAQ category. */
  async createCategory(actor: Actor, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.create);
    const input = faqCategorySchema.parse(body);
    const id = await repo.createCategory({ ...input, created_by: actor.userId });
    await audit(actor, 'category_created', 'faq_category', id, { title: input.title });
    return categoryOr404(id);
  },
  /** Renames/edits an FAQ category. */
  async updateCategory(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.edit);
    const before = await categoryOr404(id);
    const input = faqCategorySchema.parse(body);
    await repo.updateCategory(id, input);
    await audit(actor, 'category_updated', 'faq_category', id, { before: before.title, after: input.title });
    return categoryOr404(id);
  },
  /** What deleting this category would affect, for the delete-confirmation dialog: its FAQs, named, all removed with it. */
  async categoryUsage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, PERMISSION_KEYS.faq.delete);
    const faqCategory = await categoryOr404(id);
    const questions = await repo.categoryFaqQuestions(id);
    return {
      record_label: faqCategory.title,
      blocked: [],
      related: [{ key: 'faqs', label: 'FAQs', count: faqCategory.faq_count, items: questions.map((question) => ({ label: question })) }],
    };
  },

  /** Deletes the category and its FAQs. */
  async removeCategory(actor: Actor, id: number) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.delete);
    const faqCategory = await categoryOr404(id);
    await repo.removeCategory(id);
    await audit(actor, 'category_deleted', 'faq_category', id, { title: faqCategory.title, faqs: faqCategory.faq_count });
    return { deleted: 1, faqs: faqCategory.faq_count };
  },

  /** FAQs of a category, or across every category when none is given. */
  async faqs(access: ResolvedAccess, queryBuilder: FaqQuery & { categoryId?: number }) {
    accessService.require(access, PERMISSION_KEYS.faq.view);
    if (queryBuilder.categoryId) await categoryOr404(queryBuilder.categoryId);
    return repo.faqs({ categoryId: queryBuilder.categoryId, search: queryBuilder.search, tagIds: queryBuilder.tag_ids });
  },
  /** Creates an FAQ with its tags, inside one transaction. */
  async createFaq(actor: Actor, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.create);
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
  /** Edits an FAQ and replaces its tags, inside one transaction. */
  async updateFaq(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.edit);
    const before = await faqOr404(id);
    const input = await parseFaq(body);
    await repo.transaction(async (trx) => {
      await repo.updateFaq(id, { category_id: input.category_id, question: input.question, answer: input.answer, updated_by: actor.userId }, trx);
      await repo.setTags(id, input.tag_ids, trx);
    });
    await audit(actor, 'updated', 'faq', id, { before: before.question, after: input.question });
    return faqOr404(id);
  },
  /** Deletes an FAQ. */
  async removeFaq(actor: Actor, id: number) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.delete);
    const faq = await faqOr404(id);
    await repo.removeFaq(id);
    await audit(actor, 'deleted', 'faq', id, { question: faq.question });
    return { deleted: 1 };
  },

  /** Lists FAQ tags. */
  tags(access: ResolvedAccess, queryBuilder: Partial<FaqTagQuery> = {}) {
    accessService.require(access, PERMISSION_KEYS.faq.view);
    return repo.tags(queryBuilder);
  },
  /** New tag from the FAQ form ("Create Tags"); colours rotate unless one is given. */
  async createTag(actor: Actor, body: unknown) {
    if (!accessService.can(actor.access, PERMISSION_KEYS.faq.create) && !accessService.can(actor.access, PERMISSION_KEYS.faq.edit)) throw AppError.forbidden();
    const input = faqTagSchema.parse(body);
    const color = input.color ?? TAG_COLORS[(await repo.tagCount()) % TAG_COLORS.length]!;
    const tag = await repo.createTag({ name: input.name, color });
    await audit(actor, 'tag_created', 'faq_tag', tag.id, { name: tag.name });
    return tag;
  },
  /** Settings → FAQ Tags: rename or recolour a tag. */
  async updateTag(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.edit);
    const before = await repo.findTag(id);
    if (!before) throw AppError.notFound('Tag not found');
    const input = faqTagSchema.parse(body);
    await repo.updateTag(id, { name: input.name, color: input.color ?? before.color });
    await audit(actor, 'tag_updated', 'faq_tag', id, { before: before.name, after: input.name });
    return repo.findTag(id);
  },
  /** Settings → FAQ Tags: deletes a tag; it comes off the FAQs that had it. */
  async removeTag(actor: Actor, id: number) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.delete);
    const tag = await repo.findTag(id);
    if (!tag) throw AppError.notFound('Tag not found');
    const faqs = await repo.removeTag(id);
    await audit(actor, 'tag_deleted', 'faq_tag', id, { name: tag.name, faqs });
    return { deleted: 1, faqs };
  },
  /** What deleting this tag would affect, for the delete-confirmation dialog: the FAQs it comes off, named. */
  async tagUsage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, PERMISSION_KEYS.faq.delete);
    const tag = await repo.findTag(id);
    if (!tag) throw AppError.notFound('Tag not found');
    const questions = await repo.tagFaqQuestions(id);
    return {
      record_label: tag.name,
      blocked: [],
      related: [{ key: 'faqs', label: 'FAQs', count: questions.length, items: questions.map((question) => ({ label: question })) }],
    };
  },

  /** Load FAQs: the prewritten FAQs, each marked when it is already in the FAQ tab. */
  templates(access: ResolvedAccess) {
    accessService.require(access, PERMISSION_KEYS.faq.create);
    return repo.templates();
  },

  /**
   * Adds the chosen templates: creates missing categories and tags, and skips a question its category already has.
   * Returns how many were added and the questions skipped.
   */
  async loadTemplates(actor: Actor, body: unknown) {
    accessService.require(actor.access, PERMISSION_KEYS.faq.create);
    const { template_ids } = faqLoadSchema.parse(body);
    const templates = await repo.templatesByIds(template_ids);
    if (!templates.length) throw AppError.unprocessable('Please correct the highlighted fields', { template_ids: 'Choose at least one FAQ' });
    const result = await repo.transaction(async (trx) => {
      const categories = new Map<string, number>();
      const tags = new Map<string, number>();
      let tagCount = await repo.tagCount(trx);
      const added: string[] = [];
      const skipped: string[] = [];
      for (const faqTemplate of templates) {
        const key = faqTemplate.category.toLowerCase();
        let categoryId = categories.get(key) ?? (await repo.categoryIdByTitle(faqTemplate.category, trx));
        if (!categoryId) {
          categoryId = await repo.createCategory({ title: faqTemplate.category, description: `FAQs related to ${key} are shown here`, created_by: actor.userId }, trx);
        }
        categories.set(key, categoryId);
        if (await repo.faqExists(categoryId, faqTemplate.question, trx)) { skipped.push(faqTemplate.question); continue; }
        const tagIds: number[] = [];
        for (const name of faqTemplate.tags) {
          const tagKey = name.toLowerCase();
          let tagId = tags.get(tagKey) ?? (await repo.tagByName(name, trx))?.id;
          if (!tagId) tagId = (await repo.createTag({ name, color: TAG_COLORS[tagCount++ % TAG_COLORS.length]! }, trx)).id;
          tags.set(tagKey, tagId);
          tagIds.push(tagId);
        }
        const faqId = await repo.createFaq({ category_id: categoryId, question: faqTemplate.question, answer: faqTemplate.answer, created_by: actor.userId, updated_by: actor.userId }, trx);
        await repo.setTags(faqId, [...new Set(tagIds)], trx);
        added.push(faqTemplate.question);
      }
      return { added, skipped };
    });
    if (result.added.length) await audit(actor, 'templates_loaded', 'faq', null, { questions: result.added });
    return { added: result.added.length, skipped: result.skipped };
  },
};
