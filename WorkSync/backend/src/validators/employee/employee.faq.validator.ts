import { z } from 'zod';

const id = z.coerce.number().int().positive();
const required = (label: string, max: number) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `Use at most ${max} characters`);

export const faqCategorySchema = z.object({
  title: required('Title', 100),
  description: z.string().trim().max(1000, 'Use at most 1000 characters').nullish().transform((value) => value || null),
});
export type FaqCategoryInput = z.infer<typeof faqCategorySchema>;

export const faqSchema = z.object({
  category_id: id,
  question: required('Question', 255),
  answer: required('Answer', 5000),
  tag_ids: z.array(id).max(20, 'Choose at most 20 tags').default([]).transform((ids) => [...new Set(ids)]),
});
export type FaqInput = z.infer<typeof faqSchema>;

export const faqTagSchema = z.object({
  name: required('Tag', 50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a colour').optional(),
});

/** Search (question or answer) and tag filter: ?search=…&tag_ids=1,2 */
export const faqQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  tag_ids: z.string().optional().transform((value) => (value ? value.split(',').map(Number).filter((count) => Number.isInteger(count) && count > 0) : [])),
});
export type FaqQuery = z.infer<typeof faqQuerySchema>;

export const faqCategoryQuerySchema = z.object({ search: z.string().trim().max(100).optional() });

/** Settings → Employee → FAQ Tags: search by name, sort by name. */
export const faqTagQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
});
export type FaqTagQuery = z.infer<typeof faqTagQuerySchema>;

/** Load FAQs: the templates to add. */
export const faqLoadSchema = z.object({
  template_ids: z.array(id, { error: 'Choose at least one FAQ' }).min(1, 'Choose at least one FAQ').max(500).transform((ids) => [...new Set(ids)]),
});
