import { db } from '../../config/database.js';
import type { OrgChartMember } from '../../types/employee/employee.orgChart.types.js';

export const orgChartRepository = {
  /** Active employees with their position and reporting manager, oldest first. */
  async members(): Promise<OrgChartMember[]> {
    return db('employees as e')
      .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
      .leftJoin('job_positions as jp', 'jp.id', 'w.job_position_id')
      .where('e.is_active', true)
      .orderBy('e.id')
      .select(
        'e.id', 'e.photo_url', 'w.reporting_manager_id', 'jp.name as job_position',
        db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as name"),
      );
  },
};
