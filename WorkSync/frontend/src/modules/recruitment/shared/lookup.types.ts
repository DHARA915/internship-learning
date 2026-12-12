/** A row of a recruitment list made of unique names: sources, rejection reasons, skill zones (which also have a description). */
export interface NameRow { id: number; name: string; is_active: boolean; created_at: string; description?: string | null }
export interface NameBody { name: string; is_active: boolean; description?: string | null }
export interface NameParams { search?: string; order?: 'asc' | 'desc'; active?: 'true' | 'false' }
