import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { holidayRepository as repo } from '../../repositories/leave/leave.holiday.repository.js';
import { holidaySchema, type HolidayInput, type HolidayQuery } from '../../validators/leave/leave.configuration.validator.js';
import { audit, invalid, leaveChanged, type Actor } from './leave.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

const keys = PERMISSION_KEYS.holiday;

async function findOr404(id: number) {
  const holiday = await repo.findById(id);
  if (!holiday) throw AppError.notFound('Holiday not found');
  return holiday;
}

/** Validates the form and checks that every chosen department, position, employee and company still exists. */
async function parse(body: unknown, exceptId?: number): Promise<HolidayInput> {
  const input = holidaySchema.parse(body);
  const [departments, positions, employees, companies] = await Promise.all([
    repo.missing('departments', input.department_ids), repo.missing('job_positions', input.job_position_ids),
    repo.missing('employees', input.employee_ids), repo.missing('companies', input.company_id ? [input.company_id] : []),
  ]);
  const errors: Record<string, string> = {};
  if (departments.length) errors.department_ids = 'Some chosen departments no longer exist';
  if (positions.length) errors.job_position_ids = 'Some chosen job positions no longer exist';
  if (employees.length) errors.employee_ids = 'Some chosen employees are no longer active';
  if (companies.length) errors.company_id = 'This company no longer exists';
  if (await repo.nameTaken(input.name, input.start_date, exceptId)) errors.name = 'A holiday with this name already starts on this date';
  if (Object.keys(errors).length) throw invalid(errors);
  return input;
}

/** Leave → Holidays: public holidays, for everyone or for chosen departments, job positions and employees. */
export const holidayService = {
  /** Lists holidays. */
  list(access: ResolvedAccess, filters: HolidayQuery) {
    accessService.require(access, keys.view);
    return repo.list(filters);
  },

  /** One holiday by id. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return findOr404(id);
  },

  /** Creates a holiday (one-off or yearly, for everyone or chosen departments / positions / employees). */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const id = await repo.save(await parse(body), actor.userId);
    const holiday = await findOr404(id);
    await audit(actor, 'holiday', 'create', id, { name: holiday.name, start_date: holiday.start_date });
    leaveChanged();
    return holiday;
  },

  /** Updates a holiday's name, dates and scope. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    await repo.save(await parse(body, id), actor.userId, id);
    const holiday = await findOr404(id);
    await audit(actor, 'holiday', 'update', id, { name: holiday.name, start_date: holiday.start_date });
    leaveChanged();
    return holiday;
  },

  /** What deleting this holiday would take with it: who it was scoped to. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, keys.delete);
    const holiday = await findOr404(id);
    const audience = holiday.department_ids.length + holiday.job_position_ids.length + holiday.employee_ids.length;
    return {
      record_label: holiday.name,
      blocked: [],
      related: [{ key: 'audience', label: 'Audience', count: audience }],
    };
  },

  /** Deletes a holiday. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const holiday = await findOr404(id);
    await repo.remove(id);
    await audit(actor, 'holiday', 'delete', id, { name: holiday.name, start_date: holiday.start_date });
    leaveChanged();
    return { id };
  },
};
