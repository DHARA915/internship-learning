import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { RecruitmentSource, RejectionReason, SkillZone, StageTemplate, UsageCount } from '../../types/recruitment/recruitment.types.js';
import type { LookupQuery, NameInput, StageTemplateQuery } from '../../validators/recruitment/recruitment.config.validator.js';

type LookupTable = 'recruitment_sources' | 'rejection_reasons' | 'skill_zones';

/**
 * The repository of a table made of unique names (sources, rejection reasons, skill zones). `usage` lists what still refers to a row:
 * it is empty until later submodules add their tables, and the service turns a non-empty list into the 409 message.
 */
function lookupRepository<Row extends { id: number }>(table: LookupTable, columns: string[], usageOf: (id: number) => Promise<UsageCount[]>) {
  return {
    async list(filters: LookupQuery): Promise<Row[]> {
      const query = db(table).select(...columns);
      if (filters.search) query.whereILike('name', escapeLike(filters.search));
      if (filters.active) query.where({ is_active: filters.active === 'true' });
      return query.orderByRaw(`lower(name) ${filters.order === 'desc' ? 'desc' : 'asc'}`) as unknown as Row[];
    },

    async findById(id: number): Promise<Row | undefined> {
      return db(table).select(...columns).where({ id }).first();
    },

    /** Another row already has this name (capitals ignored). */
    async nameTaken(name: string, exceptId?: number): Promise<boolean> {
      const query = db(table).whereRaw('lower(name) = lower(?)', [name]);
      if (exceptId) query.whereNot('id', exceptId);
      return !!(await query.first('id'));
    },

    async create(input: NameInput, userId: number): Promise<number> {
      const [created] = await db(table).insert({ ...input, created_by: userId }).returning('id');
      return created.id as number;
    },

    async update(id: number, input: NameInput): Promise<void> {
      await db(table).where({ id }).update({ ...input, updated_at: db.fn.now() });
    },

    usage: usageOf,

    async remove(id: number): Promise<void> {
      await db(table).where({ id }).delete();
    },
  };
}

const NO_USE = async (): Promise<UsageCount[]> => [];
const NAME_COLUMNS = ['id', 'name', 'is_active', 'created_at'];

/** How many candidates reference this row through `column`, as the one `UsageCount` the delete check needs. */
const candidateUsage = (column: 'source_id' | 'rejection_reason_id') => async (id: number): Promise<UsageCount[]> => {
  const row = await db('candidates').where(column, id).count<{ count: string }>('id as count').first();
  const count = Number(row?.count ?? 0);
  return count ? [{ count, label: count === 1 ? 'candidate' : 'candidates' }] : [];
};

/** How many candidates are kept in this skill zone (`candidate_skill_zones`). */
const skillZoneUsage = async (id: number): Promise<UsageCount[]> => {
  const row = await db('candidate_skill_zones').where('skill_zone_id', id).count<{ count: string }>('id as count').first();
  const count = Number(row?.count ?? 0);
  return count ? [{ count, label: count === 1 ? 'candidate' : 'candidates' }] : [];
};

/** Recruitment → Configuration and Skill Zone. */
export const recruitmentSourceRepository = lookupRepository<RecruitmentSource>('recruitment_sources', NAME_COLUMNS, candidateUsage('source_id'));
export const rejectionReasonRepository = lookupRepository<RejectionReason>('rejection_reasons', NAME_COLUMNS, candidateUsage('rejection_reason_id'));
export const skillZoneRepository = lookupRepository<SkillZone>('skill_zones', [...NAME_COLUMNS, 'description'], skillZoneUsage);

const STAGE_COLUMNS = ['id', 'name', 'stage_type', 'sequence', 'created_at'];

export const stageTemplateRepository = {
  async list(filters: StageTemplateQuery): Promise<StageTemplate[]> {
    const query = db('stage_templates').select(...STAGE_COLUMNS);
    if (filters.search) query.whereILike('name', escapeLike(filters.search));
    return query.orderBy('sequence') as unknown as StageTemplate[];
  },

  async findById(id: number): Promise<StageTemplate | undefined> {
    return db('stage_templates').select(...STAGE_COLUMNS).where({ id }).first();
  },

  /** The stage that already holds this order, if any. */
  async findBySequence(sequence: number, exceptId?: number): Promise<StageTemplate | undefined> {
    const query = db('stage_templates').select(...STAGE_COLUMNS).where({ sequence });
    if (exceptId) query.whereNot('id', exceptId);
    return query.first();
  },

  async nextSequence(): Promise<number> {
    const last = await db('stage_templates').max<{ max: number | null }>('sequence as max').first();
    return (last?.max ?? 0) + 1;
  },

  async create(input: { name: string; stage_type: string; sequence: number }, userId: number): Promise<number> {
    const [created] = await db('stage_templates').insert({ ...input, created_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: { name: string; stage_type: string; sequence: number }): Promise<void> {
    await db('stage_templates').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  usage: NO_USE as (id: number) => Promise<UsageCount[]>,

  async remove(id: number): Promise<void> {
    await db('stage_templates').where({ id }).delete();
  },

  /** Puts the templates in `orderedIds` order (1, 2, 3 ...). Two passes avoid the unique `sequence` constraint colliding on the way. */
  async reorder(orderedIds: number[]): Promise<void> {
    await db.transaction(async (trx) => {
      for (const [index, id] of orderedIds.entries()) {
        await trx('stage_templates').where({ id }).update({ sequence: -(index + 1) });
      }
      for (const [index, id] of orderedIds.entries()) {
        await trx('stage_templates').where({ id }).update({ sequence: index + 1, updated_at: trx.fn.now() });
      }
    });
  },
};
