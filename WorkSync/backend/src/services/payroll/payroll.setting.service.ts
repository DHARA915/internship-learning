import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { payrollSettingRepository as repo } from '../../repositories/payroll/payroll.setting.repository.js';
import { payrollSettingSchema } from '../../validators/payroll/payroll.setting.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Actor } from '../shared/service.helpers.js';
import { audit, payrollChanged } from './payroll.shared.js';

const keys = PERMISSION_KEYS.payrollSetting;

/** Payroll → Configuration → Settings: HR executive views, HR manager and Admin change it. */
export const payrollSettingService = {
  get(access: ResolvedAccess) {
    accessService.require(access, keys.view);
    return repo.get();
  },

  async update(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const input = payrollSettingSchema.parse(body);
    const before = await repo.get();
    await repo.update(input, actor.userId);
    const after = await repo.get();
    const changed = (['overtime_multiplier', 'employer_pf_percent', 'gratuity_percent'] as const).filter((field) => before[field] !== after[field]);
    await audit(actor, 'setting', 'update', 1, Object.fromEntries(changed.map((field) => [field, { from: before[field], to: after[field] }])));
    payrollChanged();
    return after;
  },
};
