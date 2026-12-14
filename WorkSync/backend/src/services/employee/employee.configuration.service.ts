import { ZodError } from 'zod';
import { configKey } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { configurationRepository as repo, configLabel, configSteps } from '../../repositories/employee/employee.configuration.repository.js';
import { CONFIG_SCHEMAS, scheduleDaysSchema, type ConfigQuery, type ConfigType } from '../../validators/employee/employee.configuration.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const audit = (actor: Actor, type: ConfigType, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `configuration.${type}.${what}`, targetType: type, targetId, ip: actor.ip ?? null, details });
const dayName = (day: string) => day[0]!.toUpperCase() + day.slice(1);
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

/** Validates the body for its list, and checks references the schema can't (chosen shifts / work types still exist). */
async function parse(type: ConfigType, body: unknown) {
  const input = CONFIG_SCHEMAS[type].parse(body) as Record<string, unknown>;
  const steps = configSteps(type);
  if (steps && (await repo.countExisting(steps.refTable, input.steps as number[])) !== (input.steps as number[]).length) {
    throw invalid({ steps: 'A chosen value no longer exists' });
  }
  if (type === 'shift-schedules' && !(await repo.countExisting('shifts', [input.shift_id as number]))) {
    throw invalid({ shift_id: 'Selected shift no longer exists' });
  }
  if (type === 'additional-info-fields') input.options = JSON.stringify(input.options);
  return input;
}

/** Writes the row (and a rotation's steps) in one transaction. */
async function save(type: ConfigType, { steps: stepIds, ...row }: Record<string, unknown>, id?: number) {
  return repo.transaction(async (trx) => {
    let rowId = id;
    if (rowId === undefined) rowId = await repo.create(type, row, trx);
    else if (!(await repo.update(type, rowId, row, trx))) throw AppError.notFound(`${configLabel(type)} not found`);
    const steps = configSteps(type);
    if (steps) await repo.setSteps(steps, rowId, stepIds as number[], trx);
    return rowId;
  });
}

/** Horilla "Create Employee Shift Schedule": the same hours for several days, one row per day, all or nothing. */
async function createSchedules(actor: Actor, { days: rawDays, ...body }: Record<string, unknown>) {
  const days = scheduleDaysSchema.safeParse(rawDays);
  let input: Record<string, unknown>;
  try {
    input = await parse('shift-schedules', { ...body, day: days.success ? days.data[0] : 'monday' });
  } catch (err) {
    // Errors of the other fields still show, with the day error alongside.
    if (!days.success && err instanceof ZodError) throw new ZodError([...err.issues, { ...days.error.issues[0]!, path: ['days'] }]);
    throw err;
  }
  if (!days.success) throw invalid({ days: days.error.issues[0]!.message });
  const taken = new Set(await repo.scheduledDays(input.shift_id as number));
  const clash = days.data.filter((data) => taken.has(data));
  if (clash.length) throw invalid({ days: `This shift already has a schedule for ${list(clash.map(dayName))}` });

  const ids = await repo.transaction(async (trx) => {
    const out: number[] = [];
    for (const day of days.data) out.push(await repo.create('shift-schedules', { ...input, day }, trx));
    return out;
  });
  const row = await repo.findById('shift-schedules', ids[0]!);
  await audit(actor, 'shift-schedules', 'created', ids.length === 1 ? ids[0]! : null, { shift: row?.name, days: days.data });
  return { ...row, created: ids.length };
}

/**
 * Employee → Configuration: shifts, shift schedules, rotating shifts, work types, rotating work types,
 * employee types, tags, additional info fields and disciplinary action types.
 */
export const configurationService = {
  /** Lists the rows of one configuration list (shifts, work types, tags, ...). */
  list(access: ResolvedAccess, type: ConfigType, queryBuilder: ConfigQuery) {
    accessService.require(access, configKey(type, 'view'));
    return repo.list(type, queryBuilder);
  },

  /** Creates a configuration row; shift schedules with several chosen days create one row per day instead. */
  async create(actor: Actor, type: ConfigType, body: unknown) {
    accessService.require(actor.access, configKey(type, 'create'));
    if (type === 'shift-schedules' && body && typeof body === 'object' && 'days' in body) return createSchedules(actor, body as Record<string, unknown>);
    const input = await parse(type, body);
    const id = await save(type, input);
    const row = await repo.findById(type, id);
    await audit(actor, type, 'created', id, { name: row?.name });
    return row;
  },

  /** Edits a configuration row. */
  async update(actor: Actor, type: ConfigType, id: number, body: unknown) {
    accessService.require(actor.access, configKey(type, 'edit'));
    const before = await repo.findById(type, id);
    if (!before) throw AppError.notFound(`${configLabel(type)} not found`);
    const input = await parse(type, body);
    await save(type, input, id);
    const after = await repo.findById(type, id);
    await audit(actor, type, 'updated', id, { before: before.name, after: after?.name });
    return after;
  },

  /** Deletes rows that nothing uses; if any is still used, nothing is deleted and the message says where. */
  async remove(actor: Actor, type: ConfigType, ids: number[]) {
    accessService.require(actor.access, configKey(type, 'delete'));
    const rows = await repo.findNames(type, ids);
    if (rows.length !== ids.length) throw AppError.notFound(`${configLabel(type)} not found`);
    const used = await repo.usage(type, ids);
    if (used.size) {
      const lines = rows.filter((row) => used.has(row.id)).map((row) => `"${row.name}" is used by ${list(used.get(row.id)!)}`);
      throw AppError.conflict(`${lines.join('. ')}. Move or remove them first, then delete.`);
    }
    const deleted = await repo.remove(type, ids);
    await audit(actor, type, 'deleted', ids.length === 1 ? ids[0]! : null, { names: rows.map((row) => row.name) });
    return { deleted };
  },
};
