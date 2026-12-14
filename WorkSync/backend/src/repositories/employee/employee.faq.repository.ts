import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { Faq, FaqCategory, FaqTag, FaqTemplate } from '../../types/employee/employee.faq.types.js';

/** Tags of each FAQ as a JSON array, ordered by name. */
const TAGS = db.raw(`coalesce((select json_agg(json_build_object('id', t.id, 'name', t.name, 'color', t.color) order by t.name)
  from faq_tag_links l join faq_tags t on t.id = l.tag_id where l.faq_id = f.id), '[]') as tags`);

/** Employee → Policies & Discipline → FAQ. */
export const faqRepository = {
  transaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => db.transaction(callback),

  async categories(search?: string): Promise<FaqCategory[]> {
    const queryBuilder = db('faq_categories as c').orderBy('c.title')
      .select('c.id', 'c.title', 'c.description', db.raw('(select count(*)::int from faqs f where f.category_id = c.id) as faq_count'));
    if (search) queryBuilder.whereILike('c.title', `%${search}%`);
    return queryBuilder;
  },

  async findCategory(id: number): Promise<FaqCategory | undefined> {
    return db('faq_categories as c').where('c.id', id)
      .first('c.id', 'c.title', 'c.description', db.raw('(select count(*)::int from faqs f where f.category_id = c.id) as faq_count'));
  },

  async createCategory(row: Record<string, unknown>, trx: Knex = db): Promise<number> {
    const [inserted] = await trx('faq_categories').insert(row).returning('id');
    return (inserted as { id: number }).id;
  },
  async updateCategory(id: number, row: Record<string, unknown>) {
    return db('faq_categories').where({ id }).update({ ...row, updated_at: db.fn.now() });
  },
  async removeCategory(id: number) {
    return db('faq_categories').where({ id }).del();
  },

  /** The questions a category's FAQs would take with them if it were deleted. */
  async categoryFaqQuestions(id: number): Promise<string[]> {
    return db('faqs').where({ category_id: id }).orderBy('id', 'desc').pluck('question');
  },

  /** FAQs of one category, or of every category (search across all). Search matches the question or the answer; tags narrow it (any of them). */
  async faqs(queryBuilder: { categoryId?: number; search?: string; tagIds?: number[] }): Promise<Faq[]> {
    const query = db('faqs as f').join('faq_categories as c', 'c.id', 'f.category_id')
      .select('f.id', 'f.category_id', 'c.title as category_title', 'f.question', 'f.answer', 'f.updated_at', TAGS)
      .orderBy([{ column: 'c.title' }, { column: 'f.id', order: 'desc' }]);
    if (queryBuilder.categoryId) query.where('f.category_id', queryBuilder.categoryId);
    if (queryBuilder.search) query.where((condition) => condition.whereILike('f.question', `%${queryBuilder.search}%`).orWhereILike('f.answer', `%${queryBuilder.search}%`));
    if (queryBuilder.tagIds?.length) query.whereExists(db('faq_tag_links as l').whereRaw('l.faq_id = f.id').whereIn('l.tag_id', queryBuilder.tagIds));
    return query;
  },

  async findFaq(id: number): Promise<Faq | undefined> {
    return db('faqs as f').join('faq_categories as c', 'c.id', 'f.category_id').where('f.id', id)
      .first('f.id', 'f.category_id', 'c.title as category_title', 'f.question', 'f.answer', 'f.updated_at', TAGS);
  },

  async createFaq(row: Record<string, unknown>, trx: Knex): Promise<number> {
    const [inserted] = await trx('faqs').insert(row).returning('id');
    return (inserted as { id: number }).id;
  },
  async updateFaq(id: number, row: Record<string, unknown>, trx: Knex) {
    return trx('faqs').where({ id }).update({ ...row, updated_at: trx.fn.now() });
  },
  async setTags(faqId: number, tagIds: number[], trx: Knex) {
    await trx('faq_tag_links').where({ faq_id: faqId }).del();
    if (tagIds.length) await trx('faq_tag_links').insert(tagIds.map((tag_id) => ({ faq_id: faqId, tag_id })));
  },
  async removeFaq(id: number) {
    return db('faqs').where({ id }).del();
  },

  async tags(queryBuilder: { search?: string; order?: 'asc' | 'desc' } = {}): Promise<FaqTag[]> {
    const query = db('faq_tags').orderByRaw(`lower(name) ${queryBuilder.order === 'desc' ? 'desc' : 'asc'}`).select('id', 'name', 'color');
    if (queryBuilder.search) query.whereILike('name', `%${queryBuilder.search}%`);
    return query;
  },
  async findTag(id: number): Promise<FaqTag | undefined> {
    return db('faq_tags').where({ id }).first('id', 'name', 'color');
  },
  /** The FAQs a tag is on (questions, newest first), for the delete-confirmation dialog. */
  async tagFaqQuestions(id: number): Promise<string[]> {
    return db('faq_tag_links as l').join('faqs as f', 'f.id', 'l.faq_id').where('l.tag_id', id).orderBy('f.id', 'desc').pluck('f.question');
  },
  async updateTag(id: number, row: { name: string; color: string }) {
    return db('faq_tags').where({ id }).update(row);
  },
  /** Deletes a tag (it comes off every FAQ); returns how many FAQs used it. */
  async removeTag(id: number): Promise<number> {
    return db.transaction(async (trx) => {
      const [row] = await trx('faq_tag_links').where({ tag_id: id }).count<{ count: string }[]>('faq_id as count');
      await trx('faq_tags').where({ id }).del();
      return Number(row?.count ?? 0);
    });
  },
  async createTag(row: { name: string; color: string }, trx: Knex = db): Promise<FaqTag> {
    const [tag] = await trx('faq_tags').insert(row).returning(['id', 'name', 'color']);
    return tag as FaqTag;
  },
  async missingTags(ids: number[]): Promise<number[]> {
    if (!ids.length) return [];
    const found = new Set((await db('faq_tags').whereIn('id', ids).pluck('id')) as number[]);
    return ids.filter((id) => !found.has(id));
  },
  async tagCount(trx: Knex = db): Promise<number> {
    const [row] = await trx('faq_tags').count<{ count: string }[]>('id as count');
    return Number(row?.count ?? 0);
  },

  /** Load FAQs: every template, with `loaded` = an FAQ with that question is already in a category of that name. */
  async templates(): Promise<FaqTemplate[]> {
    return db('faq_templates as t').orderBy(['t.sort_order', 't.id']).select('t.id', 't.category', 't.question', 't.answer', 't.tags',
      db.raw(`exists (select 1 from faqs f join faq_categories c on c.id = f.category_id
        where lower(c.title) = lower(t.category) and lower(f.question) = lower(t.question)) as loaded`));
  },
  async templatesByIds(ids: number[]): Promise<FaqTemplate[]> {
    return db('faq_templates').whereIn('id', ids).orderBy(['sort_order', 'id']).select('id', 'category', 'question', 'answer', 'tags');
  },
  async categoryIdByTitle(title: string, trx: Knex): Promise<number | undefined> {
    return (await trx('faq_categories').whereRaw('lower(title) = lower(?)', [title]).first('id'))?.id;
  },
  async tagByName(name: string, trx: Knex): Promise<FaqTag | undefined> {
    return trx('faq_tags').whereRaw('lower(name) = lower(?)', [name]).first('id', 'name', 'color');
  },
  async faqExists(categoryId: number, question: string, trx: Knex) {
    return !!(await trx('faqs').where({ category_id: categoryId }).whereRaw('lower(question) = lower(?)', [question]).first('id'));
  },
};
