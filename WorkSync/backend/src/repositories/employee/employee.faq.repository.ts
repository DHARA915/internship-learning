import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { Faq, FaqCategory, FaqTag } from '../../types/employee/employee.faq.types.js';

/** Tags of each FAQ as a JSON array, ordered by name. */
const TAGS = db.raw(`coalesce((select json_agg(json_build_object('id', t.id, 'name', t.name, 'color', t.color) order by t.name)
  from faq_tag_links l join faq_tags t on t.id = l.tag_id where l.faq_id = f.id), '[]') as tags`);

/** Employee → Policies & Discipline → FAQ. */
export const faqRepository = {
  transaction: <T>(fn: (trx: Knex.Transaction) => Promise<T>) => db.transaction(fn),

  async categories(search?: string): Promise<FaqCategory[]> {
    const q = db('faq_categories as c').orderBy('c.title')
      .select('c.id', 'c.title', 'c.description', db.raw('(select count(*)::int from faqs f where f.category_id = c.id) as faq_count'));
    if (search) q.whereILike('c.title', `%${search}%`);
    return q;
  },

  async findCategory(id: number): Promise<FaqCategory | undefined> {
    return db('faq_categories as c').where('c.id', id)
      .first('c.id', 'c.title', 'c.description', db.raw('(select count(*)::int from faqs f where f.category_id = c.id) as faq_count'));
  },

  async createCategory(row: Record<string, unknown>): Promise<number> {
    const [r] = await db('faq_categories').insert(row).returning('id');
    return (r as { id: number }).id;
  },
  async updateCategory(id: number, row: Record<string, unknown>) {
    return db('faq_categories').where({ id }).update({ ...row, updated_at: db.fn.now() });
  },
  async removeCategory(id: number) {
    return db('faq_categories').where({ id }).del();
  },

  /** FAQs of one category, or of every category (search across all). Search matches the question or the answer; tags narrow it (any of them). */
  async faqs(q: { categoryId?: number; search?: string; tagIds?: number[] }): Promise<Faq[]> {
    const query = db('faqs as f').join('faq_categories as c', 'c.id', 'f.category_id')
      .select('f.id', 'f.category_id', 'c.title as category_title', 'f.question', 'f.answer', 'f.updated_at', TAGS)
      .orderBy([{ column: 'c.title' }, { column: 'f.id', order: 'desc' }]);
    if (q.categoryId) query.where('f.category_id', q.categoryId);
    if (q.search) query.where((w) => w.whereILike('f.question', `%${q.search}%`).orWhereILike('f.answer', `%${q.search}%`));
    if (q.tagIds?.length) query.whereExists(db('faq_tag_links as l').whereRaw('l.faq_id = f.id').whereIn('l.tag_id', q.tagIds));
    return query;
  },

  async findFaq(id: number): Promise<Faq | undefined> {
    return db('faqs as f').join('faq_categories as c', 'c.id', 'f.category_id').where('f.id', id)
      .first('f.id', 'f.category_id', 'c.title as category_title', 'f.question', 'f.answer', 'f.updated_at', TAGS);
  },

  async createFaq(row: Record<string, unknown>, trx: Knex): Promise<number> {
    const [r] = await trx('faqs').insert(row).returning('id');
    return (r as { id: number }).id;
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

  async tags(): Promise<FaqTag[]> {
    return db('faq_tags').orderBy('name').select('id', 'name', 'color');
  },
  async createTag(row: { name: string; color: string }): Promise<FaqTag> {
    const [tag] = await db('faq_tags').insert(row).returning(['id', 'name', 'color']);
    return tag as FaqTag;
  },
  async missingTags(ids: number[]): Promise<number[]> {
    if (!ids.length) return [];
    const found = new Set((await db('faq_tags').whereIn('id', ids).pluck('id')) as number[]);
    return ids.filter((id) => !found.has(id));
  },
  async tagCount(): Promise<number> {
    const [r] = await db('faq_tags').count<{ count: string }[]>('id as count');
    return Number(r?.count ?? 0);
  },
};
