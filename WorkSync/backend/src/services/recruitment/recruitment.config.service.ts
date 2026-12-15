import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import {
  recruitmentSourceRepository, rejectionReasonRepository, skillZoneRepository, stageTemplateRepository,
} from '../../repositories/recruitment/recruitment.config.repository.js';
import {
  rejectionReasonSchema, skillZoneSchema, sourceSchema, stageTemplateReorderSchema, stageTemplateSchema,
  type LookupQuery, type NameInput, type StageTemplateQuery,
} from '../../validators/recruitment/recruitment.config.validator.js';
import type { UsageCount } from '../../types/recruitment/recruitment.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** "3 candidates and 2 recruitments" for the message that refuses a delete. */
const describeUsage = (usage: UsageCount[]) => usage.map((use) => `${use.count} ${use.label}`).join(' and ');

interface LookupConfig<Row extends { id: number; name: string }> {
  /** Singular for messages ("source"), the audit entity ("source"), and the permission keys that guard it. */
  noun: string;
  keys: { view: string; create: string; edit: string; delete: string };
  schema: { parse: (body: unknown) => NameInput };
  /** What to do instead of deleting a row that is in use. */
  instead: string;
  repo: {
    list: (query: LookupQuery) => Promise<Row[]>; findById: (id: number) => Promise<Row | undefined>;
    nameTaken: (name: string, exceptId?: number) => Promise<boolean>; create: (input: NameInput, userId: number) => Promise<number>;
    update: (id: number, input: NameInput) => Promise<void>; usage: (id: number) => Promise<UsageCount[]>; remove: (id: number) => Promise<void>;
  };
}

/** The service of a list of unique names (sources, rejection reasons, skill zones): same rules, different wording and permission keys. */
function lookupService<Row extends { id: number; name: string }>(config: LookupConfig<Row>) {
  const { repo, keys, noun } = config;
  const capitalized = noun.charAt(0).toUpperCase() + noun.slice(1);

  async function findOr404(id: number) {
    const row = await repo.findById(id);
    if (!row) throw AppError.notFound(`This ${noun} no longer exists. Reload the list to see the current ones.`);
    return row;
  }

  async function parse(body: unknown, exceptId?: number) {
    const input = config.schema.parse(body);
    if (await repo.nameTaken(input.name, exceptId)) throw invalid({ name: `${capitalized} "${input.name}" already exists. Use another name, or edit the existing ${noun}.` });
    return input;
  }

  return {
    /** Lists the rows of this lookup. */
    list(access: ResolvedAccess, query: LookupQuery) {
      accessService.require(access, keys.view);
      return repo.list(query);
    },

    /** Creates a row; the name must be unique for this lookup. */
    async create(actor: Actor, body: unknown) {
      accessService.require(actor.access, keys.create);
      const input = await parse(body);
      const id = await repo.create(input, actor.userId);
      await audit(actor, noun.replace(/ /g, '_'), 'create', id, { name: input.name });
      recruitmentChanged();
      return findOr404(id);
    },

    /** Renames/edits a row; the new name must still be unique. */
    async update(actor: Actor, id: number, body: unknown) {
      accessService.require(actor.access, keys.edit);
      await findOr404(id);
      const input = await parse(body, id);
      await repo.update(id, input);
      await audit(actor, noun.replace(/ /g, '_'), 'update', id, { name: input.name });
      recruitmentChanged();
      return findOr404(id);
    },

    /** Deletes a row; refused (409, naming what uses it) if it is referenced anywhere. */
    async remove(actor: Actor, id: number) {
      accessService.require(actor.access, keys.delete);
      const row = await findOr404(id);
      const usage = (await repo.usage(id)).filter((use) => use.count > 0);
      if (usage.length) throw AppError.conflict(`${capitalized} "${row.name}" is already in use (${describeUsage(usage)}), so it can't be deleted. ${config.instead}`);
      await repo.remove(id);
      await audit(actor, noun.replace(/ /g, '_'), 'delete', id, { name: row.name });
      recruitmentChanged();
      return { id };
    },
  };
}

const configKeys = PERMISSION_KEYS.recruitmentConfig;

/** Recruitment → Configuration → Sources, Rejection Reasons and Stage Templates; HR executive views, HR manager and Admin manage. */
export const recruitmentSourceService = lookupService({
  noun: 'source', keys: configKeys, schema: sourceSchema, repo: recruitmentSourceRepository,
  instead: 'Mark it inactive instead: nobody can choose it for new candidates and the history stays.',
});
export const rejectionReasonService = lookupService({
  noun: 'rejection reason', keys: configKeys, schema: rejectionReasonSchema, repo: rejectionReasonRepository,
  instead: 'Mark it inactive instead: nobody can choose it for new rejections and the history stays.',
});

/** Recruitment → Skill Zone: HR executive creates and edits, HR manager and Admin also delete. */
export const skillZoneService = lookupService({
  noun: 'skill zone', keys: PERMISSION_KEYS.skillZone, schema: skillZoneSchema, repo: skillZoneRepository,
  instead: 'Remove its candidates from the zone first, or mark it inactive so it is not offered any more.',
});

const stageKeys = PERMISSION_KEYS.recruitmentConfig;

/** Recruitment → Configuration → Stage Templates: the default pipeline (name, stage_type, unique sequence) a new recruitment starts from. */
export const stageTemplateService = {
  /** Lists stage templates in order. */
  list(access: ResolvedAccess, query: StageTemplateQuery) {
    accessService.require(access, stageKeys.view);
    return stageTemplateRepository.list(query);
  },

  /** Adds a stage template at the given (or next free) sequence. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, stageKeys.create);
    const input = stageTemplateSchema.parse(body);
    const sequence = input.sequence ?? await stageTemplateRepository.nextSequence();
    await this.assertSequenceFree(sequence);
    const id = await stageTemplateRepository.create({ name: input.name, stage_type: input.stage_type, sequence }, actor.userId);
    await audit(actor, 'stage_template', 'create', id, { name: input.name });
    recruitmentChanged();
    return this.findOr404(id);
  },

  /** Edits a stage template's name, type or order. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, stageKeys.edit);
    const current = await this.findOr404(id);
    const input = stageTemplateSchema.parse(body);
    const sequence = input.sequence ?? current.sequence;
    await this.assertSequenceFree(sequence, id);
    await stageTemplateRepository.update(id, { name: input.name, stage_type: input.stage_type, sequence });
    await audit(actor, 'stage_template', 'update', id, { name: input.name });
    recruitmentChanged();
    return this.findOr404(id);
  },

  /** Deletes a stage template; refused (409) while any recruitment still uses it. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, stageKeys.delete);
    const stage = await this.findOr404(id);
    const usage = (await stageTemplateRepository.usage(id)).filter((use) => use.count > 0);
    if (usage.length) throw AppError.conflict(`Stage "${stage.name}" is already in use (${describeUsage(usage)}), so it can't be deleted. Change those recruitments to another stage first.`);
    await stageTemplateRepository.remove(id);
    await audit(actor, 'stage_template', 'delete', id, { name: stage.name });
    recruitmentChanged();
    return { id };
  },

  async findOr404(id: number) {
    const stage = await stageTemplateRepository.findById(id);
    if (!stage) throw AppError.notFound('This stage no longer exists. Reload the list to see the current stages.');
    return stage;
  },

  /** A sequence number already used by another stage template, if any. */
  async assertSequenceFree(sequence: number, exceptId?: number) {
    const holder = await stageTemplateRepository.findBySequence(sequence, exceptId);
    if (holder) throw invalid({ sequence: `Order ${sequence} is already used by "${holder.name}". Choose another order, or leave it empty to add the stage last.` });
  },

  /** Drags the stage templates into a new order; the set of ids must be exactly the current templates. */
  async reorder(actor: Actor, body: unknown) {
    accessService.require(actor.access, stageKeys.edit);
    const { stage_ids } = stageTemplateReorderSchema.parse(body);
    const existing = await stageTemplateRepository.list({});
    const ids = new Set(existing.map((stage) => stage.id));
    if (stage_ids.length !== existing.length || stage_ids.some((id) => !ids.has(id))) {
      throw AppError.conflict('The stage list has changed. Reload and try again.');
    }
    await stageTemplateRepository.reorder(stage_ids);
    await audit(actor, 'stage_template', 'reorder', null, {});
    recruitmentChanged();
    return stageTemplateRepository.list({});
  },
};
