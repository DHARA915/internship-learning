import { db } from '../../config/database.js';
import { EMPLOYEE_NAME } from '../../utils/sqlText.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { AssetCategoryCount, BirthdayRow } from '../../types/dashboard/main.dashboard.types.js';

/** Main Dashboard: only what no module's own Dashboard already works out. */
export const mainDashboardRepository = {
  /** Active employees in scope born on one of these days of the year ("12-24"). */
  async birthdaysOn(monthDays: string[], ctx: ScopeCtx): Promise<BirthdayRow[]> {
    return applyEmployeeScope(
      db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('departments as d', 'd.id', 'w.department_id').where('e.is_active', true), 'e.id', ctx)
      .whereRaw("to_char(e.dob, 'MM-DD') = any(?)", [monthDays])
      .select('e.id', db.raw(`${EMPLOYEE_NAME} as name`), 'e.photo_url', 'd.name as department', db.raw("to_char(e.dob, 'MM-DD') as month_day"));
  },

  /** Every unit the company owns by category, the biggest category first. */
  async assetCategories(): Promise<AssetCategoryCount[]> {
    return db('asset_items as i').join('assets as a', 'a.id', 'i.asset_id').join('asset_categories as c', 'c.id', 'a.category_id').groupBy('c.id', 'c.name')
      .select('c.name', db.raw('count(*)::int as count')).orderBy('count', 'desc').orderBy('c.name');
  },
};
