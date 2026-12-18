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
    await repo.update(input.overtime_multiplier, actor.userId);
    await audit(actor, 'setting', 'update', 1, { overtime_multiplier: { from: before.overtime_multiplier, to: input.overtime_multiplier } });
    payrollChanged();
    return repo.get();
  },
};
