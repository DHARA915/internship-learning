import { z } from 'zod';

/** Horilla "FAQ category Create": Title and Description. */
export const faqCategorySchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  description: z.string(),
});
export type FaqCategoryValues = z.infer<typeof faqCategorySchema>;

/** Horilla "FAQ Create": Question, Answer and Tags (text ids). */
export const faqSchema = z.object({
  question: z.string().trim().min(1, 'Question is required'),
  answer: z.string().trim().min(1, 'Answer is required'),
  tag_ids: z.array(z.string()),
});
export type FaqValues = z.infer<typeof faqSchema>;

/** Horilla "Create Ticket Tag": Title and Color. */
export const faqTagSchema = z.object({
  name: z.string().trim().min(1, 'Title is required'),
  color: z.string().trim().min(1, 'Color is required'),
});
export type FaqTagValues = z.infer<typeof faqTagSchema>;
