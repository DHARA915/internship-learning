import { describe, expect, it } from 'vitest';
import { db } from '../../../../src/config/database.js';
import { applyScope } from '../../../../src/repositories/project/project.timesheet.repository.js';
import type { ScopeCtx } from '../../../../src/types/access/access.types.js';

/** The query's condition and its values, without running it. */
const conditionOf = (ctx: ScopeCtx, view: 'own' | 'team') => {
  const { sql, bindings } = applyScope(db('timesheets as t') as never, ctx, view).toSQL();
  return { where: sql.split(' where ')[1] ?? '', whole: sql, bindings };
};

describe('Timesheets: whose entries each tab reads', () => {
  it('My Timesheets is only the viewer\'s own entries for every role, HR included', () => {
    for (const scope of ['own', 'all'] as const) {
      expect(conditionOf({ scope, employeeId: 8 }, 'own')).toMatchObject({ where: '"t"."employee_id" = ?', bindings: [8] });
    }
  });

  it('Team: the whole company for HR, the managed projects without their own entries for a manager', () => {
    expect(conditionOf({ scope: 'all', employeeId: 8 }, 'team').whole).not.toContain('where');
    const manager = conditionOf({ scope: 'own', employeeId: 2 }, 'team');
    expect(manager.whole).toContain('project_members');
    expect(manager.whole).toContain('not "t"."employee_id" = ?');
  });

  it('a viewer with no employee record has nothing of their own: "all" reads everything, any other scope nothing', () => {
    expect(conditionOf({ scope: 'all', employeeId: null }, 'own').whole).not.toContain('where');
    expect(conditionOf({ scope: 'own', employeeId: null }, 'own').bindings).toEqual([-1]);
  });
});
