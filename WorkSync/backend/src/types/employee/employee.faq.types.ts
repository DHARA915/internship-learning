export interface FaqCategory { id: number; title: string; description: string | null; faq_count: number }
export interface FaqTag { id: number; name: string; color: string }
export interface Faq {
  id: number; category_id: number; category_title: string; question: string; answer: string; tags: FaqTag[]; updated_at: string;
}
