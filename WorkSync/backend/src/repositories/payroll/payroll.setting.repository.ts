import { db } from '../../config/database.js';
import type { PayrollSettings } from '../../types/payroll/payroll.setting.types.js';
import type { PayrollSettingInput } from '../../validators/payroll/payroll.setting.validator.js';

export const payrollSettingRepository = {
  /** The single settings row (the migration creates it). */
  async get(): Promise<PayrollSettings> {
    const row = await db('payroll_settings').where({ id: 1 }).first('overtime_multiplier', 'employer_pf_percent', 'gratuity_percent', 'updated_at');
    return {
      overtime_multiplier: Number(row?.overtime_multiplier ?? 1.5), employer_pf_percent: Number(row?.employer_pf_percent ?? 12), gratuity_percent: Number(row?.gratuity_percent ?? 4.81),
      updated_at: row?.updated_at ? new Date(row.updated_at).toISOString() : '',
    };
  },

  async update(values: Partial<PayrollSettingInput>, userId: number): Promise<void> {
    await db('payroll_settings').where({ id: 1 }).update({ ...values, updated_by: userId, updated_at: db.fn.now() });
  },
};
