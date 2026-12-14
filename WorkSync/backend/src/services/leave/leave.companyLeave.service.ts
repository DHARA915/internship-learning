import { PERMISSION_KEYS } from '../../permissions/index.js';
import { WEEKDAY_NAMES } from '../../utils/leaveCalendar.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { companyLeaveRepository as repo } from '../../repositories/leave/leave.companyLeave.repository.js';
import { companyLeaveSchema } from '../../validators/leave/leave.configuration.validator.js';
import { audit, invalid, leaveChanged, type Actor } from './leave.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

const keys = PERMISSION_KEYS.companyLeave;
const ORDINALS = ['', '1st', '2nd', '3rd', '4th', '5th'];
/** "Every Sunday", "2nd Saturday": how the rule reads in the audit log. */
const describe = (rule: { weekday: number; week_of_month: number | null }) => (rule.week_of_month ? `${ORDINALS[rule.week_of_month]} ${WEEKDAY_NAMES[rule.weekday]}` : `Every ${WEEKDAY_NAMES[rule.weekday]}`);

async function findOr404(id: number) {
  const rule = await repo.findById(id);
  if (!rule) throw AppError.notFound('Company leave not found');
  return rule;
}

async function parse(body: unknown, exceptId?: number) {
  const input = companyLeaveSchema.parse(body);
  if (input.company_id && !(await repo.companyExists(input.company_id))) throw invalid({ company_id: 'This company no longer exists' });
  if (await repo.exists(input, exceptId)) throw invalid({ weekday: 'This weekly off already exists' });
  return input;
}

/** Leave → Company Leaves: the weekly offs (every Sunday, the 2nd and 4th Saturday ...). Leave days skip them when the leave type excludes company leaves. */
export const companyLeaveService = {
  /** Lists the weekly-off rules. */
  list(access: ResolvedAccess) {
    accessService.require(access, keys.view);
    return repo.list();
  },

  /** Adds a weekly-off rule (every week, or the n-th of the month, for one weekday); refused if the same rule already exists. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = await parse(body);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'company_leave', 'create', id, { rule: describe(input) });
    leaveChanged();
    return findOr404(id);
  },

  /** Updates a weekly-off rule. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    const input = await parse(body, id);
    await repo.update(id, input, actor.userId);
    await audit(actor, 'company_leave', 'update', id, { rule: describe(input) });
    leaveChanged();
    return findOr404(id);
  },

  /** Deletes a weekly-off rule. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const rule = await findOr404(id);
    await repo.remove(id);
    await audit(actor, 'company_leave', 'delete', id, { rule: describe(rule) });
    leaveChanged();
    return { id };
  },
};
