import { db } from '../../config/database.js';
import type { PayrollSettings } from '../../types/payroll/payroll.setting.types.js';

export const payrollSettingRepository = {
  /** The single settings row (the migration creates it). */
  async get(): Promise<PayrollSettings> {
    const row = await db('payroll_settings').where({ id: 1 }).first('overtime_multiplier', 'updated_at');
    return { overtime_multiplier: Number(row?.overtime_multiplier ?? 1.5), updated_at: row?.updated_at ? new Date(row.updated_at).toISOString() : '' };
  },

  async update(overtimeMultiplier: number, userId: number): Promise<void> {
    await db('payroll_settings').where({ id: 1 }).update({ overtime_multiplier: overtimeMultiplier, updated_by: userId, updated_at: db.fn.now() });
  },
};
