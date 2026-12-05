export interface FaqCategory { id: number; title: string; description: string | null; faq_count: number }
export interface FaqCategoryInput { title: string; description: string | null }
export interface FaqTag { id: number; name: string; color: string }
export interface Faq { id: number; category_id: number; category_title: string; question: string; answer: string; tags: FaqTag[] }
export interface FaqInput { category_id: number; question: string; answer: string; tag_ids: number[] }
export interface FaqListParams { categoryId?: number; search?: string; tagIds?: number[] }
