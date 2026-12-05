export interface FaqCategory { id: number; title: string; description: string | null; faq_count: number }
export interface FaqCategoryInput { title: string; description: string | null }
export interface FaqTag { id: number; name: string; color: string }
export interface FaqTagInput { name: string; color: string }
export interface FaqTagListParams { search?: string; order?: 'asc' | 'desc' }
export interface Faq { id: number; category_id: number; category_title: string; question: string; answer: string; tags: FaqTag[] }
export interface FaqInput { category_id: number; question: string; answer: string; tag_ids: number[] }
export interface FaqListParams { categoryId?: number; search?: string; tagIds?: number[] }
/** A prewritten FAQ offered by Load FAQs; `loaded` = already in the FAQ tab. */
export interface FaqTemplate { id: number; category: string; question: string; answer: string; tags: string[]; loaded: boolean }
export interface FaqLoadResult { added: number; skipped: string[] }
