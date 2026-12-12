/** Recruitment → Configuration: where candidates come from. */
export interface RecruitmentSource { id: number; name: string; is_active: boolean; created_at: string }

/** Recruitment → Configuration: why a candidate was rejected. */
export interface RejectionReason { id: number; name: string; is_active: boolean; created_at: string }

/** Recruitment → Skill Zone: a pool of candidates kept for later roles. */
export interface SkillZone { id: number; name: string; description: string | null; is_active: boolean; created_at: string }

export const STAGE_TYPES = ['initial', 'test', 'interview', 'offer', 'hired', 'cancelled'] as const;
export type StageType = (typeof STAGE_TYPES)[number];

/** Recruitment → Configuration: a standard stage new recruitments start from. */
export interface StageTemplate { id: number; name: string; stage_type: StageType; sequence: number; created_at: string }

/** What still uses a row, for the "in use" message: `{ count: 3, label: 'candidates' }`. */
export interface UsageCount { count: number; label: string }
