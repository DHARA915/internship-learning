export type { NameBody, NameParams, NameRow } from '../../../shared/lookup.types';

export type StageType = 'initial' | 'test' | 'interview' | 'offer' | 'hired' | 'cancelled';

/** Recruitment → Configuration → Stage Templates: a standard stage new recruitments start from. */
export interface StageTemplate { id: number; name: string; stage_type: StageType; sequence: number; created_at: string }
export interface StageTemplateBody { name: string; stage_type: StageType; sequence: number | null }
export interface StageTemplateParams { search?: string }
