import type { Knex } from 'knex';

/**
 * Sample organization used by the demo data.
 *
 *   Department  = where someone works          (Engineering)
 *   Position    = the kind of work / job family (Software Development)
 *   Role        = their actual title and level  (Senior Developer)
 *
 * Every department has a "<Department> Management" position for its head, who is also the
 * department manager. Department heads report to the CEO; everyone else reports to their head
 * (or to a lead inside the team).
 */
export const SAMPLE_ORG: Record<string, Record<string, string[]>> = {
  Management: {
    'Executive Leadership': ['Chief Executive Officer'],
  },
  Engineering: {
    'Engineering Management': ['Engineering Manager'],
    'Software Development': ['Junior Developer', 'Software Developer', 'Senior Developer', 'Tech Lead'],
    'Quality Assurance': ['QA Engineer', 'QA Lead'],
    Design: ['UI/UX Designer', 'Senior UI/UX Designer'],
  },
  'Human Resources': {
    'HR Management': ['HR Manager'],
    'HR Operations': ['HR Executive', 'HR Business Partner'],
    'Talent Acquisition': ['Recruiter', 'Senior Recruiter'],
  },
  Sales: {
    'Sales Management': ['Sales Manager'],
    'Inside Sales': ['Sales Executive', 'Senior Sales Executive'],
    'Business Development': ['Business Development Executive', 'Business Development Manager'],
  },
  Marketing: {
    'Marketing Management': ['Marketing Manager'],
    'Digital Marketing': ['Digital Marketing Executive', 'SEO Specialist'],
    'Product Marketing': ['Product Marketing Manager'],
  },
  Finance: {
    'Finance Management': ['Finance Manager'],
    Accounting: ['Accounts Executive', 'Accountant'],
    'Compliance & Audit': ['Compliance Officer'],
  },
  'Customer Support': {
    'Support Management': ['Support Manager'],
    'Customer Service': ['Support Executive', 'Senior Support Executive', 'Support Team Lead'],
  },
  Operations: {
    'Operations Management': ['Operations Manager'],
    'Business Analysis': ['Business Analyst', 'Senior Business Analyst'],
    'IT Support': ['IT Support Executive', 'System Administrator'],
  },
};

/** badge → [department, position, role, reporting manager badge | null] */
export const SAMPLE_ASSIGNMENTS: Record<string, [string, string, string, string | null]> = {
  EMP0001: ['Management', 'Executive Leadership', 'Chief Executive Officer', null], // Emily Carter
  // Engineering — Daniel Nguyen heads it (demo login "manager")
  EMP0002: ['Engineering', 'Engineering Management', 'Engineering Manager', 'EMP0001'],
  EMP0003: ['Engineering', 'Software Development', 'Senior Developer', 'EMP0002'],
  EMP0019: ['Engineering', 'Software Development', 'Software Developer', 'EMP0002'],
  EMP0020: ['Engineering', 'Software Development', 'Tech Lead', 'EMP0002'],
  EMP0021: ['Engineering', 'Software Development', 'Junior Developer', 'EMP0002'],
  EMP0009: ['Engineering', 'Software Development', 'Junior Developer', 'EMP0002'], // Hannah Kim (demo login "employee")
  EMP0014: ['Engineering', 'Design', 'UI/UX Designer', 'EMP0002'],
  EMP0031: ['Engineering', 'Quality Assurance', 'QA Lead', 'EMP0002'],
  EMP0029: ['Engineering', 'Quality Assurance', 'QA Engineer', 'EMP0031'],
  // Human Resources — Olivia Bennett heads it (demo login "hrmanager")
  EMP0007: ['Human Resources', 'HR Management', 'HR Manager', 'EMP0001'],
  EMP0008: ['Human Resources', 'HR Operations', 'HR Executive', 'EMP0007'], // Ahmed Hassan (demo login "hrexecutive")
  EMP0025: ['Human Resources', 'Talent Acquisition', 'Senior Recruiter', 'EMP0007'],
  // Sales
  EMP0005: ['Sales', 'Sales Management', 'Sales Manager', 'EMP0001'],
  EMP0004: ['Sales', 'Inside Sales', 'Sales Executive', 'EMP0005'],
  EMP0022: ['Sales', 'Inside Sales', 'Sales Executive', 'EMP0005'],
  EMP0023: ['Sales', 'Inside Sales', 'Senior Sales Executive', 'EMP0005'],
  EMP0006: ['Sales', 'Business Development', 'Business Development Manager', 'EMP0005'],
  EMP0024: ['Sales', 'Business Development', 'Business Development Executive', 'EMP0006'],
  // Marketing
  EMP0010: ['Marketing', 'Marketing Management', 'Marketing Manager', 'EMP0001'],
  EMP0011: ['Marketing', 'Digital Marketing', 'Digital Marketing Executive', 'EMP0010'],
  EMP0026: ['Marketing', 'Product Marketing', 'Product Marketing Manager', 'EMP0010'],
  // Finance
  EMP0012: ['Finance', 'Finance Management', 'Finance Manager', 'EMP0001'],
  EMP0013: ['Finance', 'Accounting', 'Accounts Executive', 'EMP0012'],
  EMP0030: ['Finance', 'Accounting', 'Accountant', 'EMP0012'],
  EMP0017: ['Finance', 'Compliance & Audit', 'Compliance Officer', 'EMP0012'],
  // Customer Support
  EMP0015: ['Customer Support', 'Support Management', 'Support Manager', 'EMP0001'],
  EMP0027: ['Customer Support', 'Customer Service', 'Support Executive', 'EMP0015'],
  // Operations
  EMP0028: ['Operations', 'Operations Management', 'Operations Manager', 'EMP0001'],
  EMP0018: ['Operations', 'Business Analysis', 'Business Analyst', 'EMP0028'],
  EMP0016: ['Operations', 'IT Support', 'IT Support Executive', 'EMP0028'],
};

const MARKER = ['Engineering', 'Software Development'] as const;

/** True once the sample organization has been applied (its marker position exists). */
export async function sampleOrgApplied(knex: Knex): Promise<boolean> {
  return !!(await knex('job_positions as p').join('departments as d', 'd.id', 'p.department_id')
    .whereRaw('lower(d.name) = lower(?) and lower(p.name) = lower(?)', MARKER).first('p.id'));
}

const findOrCreate = async (knex: Knex, table: string, where: Record<string, unknown>, name: string) => {
  const found = await knex(table).where(where).whereRaw('lower(name) = lower(?)', [name]).first('id');
  if (found) return found.id as number;
  const [row] = await knex(table).insert({ ...where, name }).returning('id');
  return row.id as number;
};

/**
 * Creates the sample departments, positions and roles, moves the sample employees (found by badge)
 * and their contracts onto them, sets department heads and reporting lines, then removes the old
 * departments, positions and roles that nothing uses any more.
 */
export async function applySampleOrg(knex: Knex): Promise<void> {
  await knex.transaction(async (trx) => {
    const dept: Record<string, number> = {};
    const pos: Record<string, number> = {};
    const role: Record<string, number> = {};
    for (const [d, positions] of Object.entries(SAMPLE_ORG)) {
      dept[d] = await findOrCreate(trx, 'departments', {}, d);
      for (const [p, roles] of Object.entries(positions)) {
        pos[`${d}/${p}`] = await findOrCreate(trx, 'job_positions', { department_id: dept[d] }, p);
        for (const r of roles) role[`${d}/${p}/${r}`] = await findOrCreate(trx, 'job_roles', { job_position_id: pos[`${d}/${p}`] }, r);
      }
    }

    const people: { id: number; badge_id: string }[] = await trx('employees').whereIn('badge_id', Object.keys(SAMPLE_ASSIGNMENTS)).select('id', 'badge_id');
    const idOf = Object.fromEntries(people.map((p) => [p.badge_id, p.id]));
    for (const [badge, [d, p, r, manager]] of Object.entries(SAMPLE_ASSIGNMENTS)) {
      const id = idOf[badge];
      if (!id) continue;
      const org = { department_id: dept[d], job_position_id: pos[`${d}/${p}`], job_role_id: role[`${d}/${p}/${r}`] };
      await trx('employee_work_info').where({ employee_id: id }).update({ ...org, reporting_manager_id: manager ? (idOf[manager] ?? null) : null });
      await trx('employee_contracts').where({ employee_id: id }).update(org);
      if (p.endsWith('Management') || p === 'Executive Leadership') await trx('departments').where({ id: dept[d] }).update({ manager_id: id });
    }

    // Remove what the old structure left behind, but only when nothing points at it.
    const used = (col: string) => trx('employee_work_info').whereNotNull(col).select(col)
      .union((q) => q.from('employee_contracts').whereNotNull(col).select(col));
    await trx('job_roles').whereNotIn('id', Object.values(role)).whereNotIn('id', used('job_role_id')).del();
    await trx('job_positions').whereNotIn('id', Object.values(pos)).whereNotIn('id', used('job_position_id'))
      .whereNotExists(trx('job_roles as r').whereRaw('r.job_position_id = job_positions.id')).del();
    await trx('departments').whereNotIn('id', Object.values(dept)).whereNotIn('id', used('department_id'))
      .whereNotExists(trx('job_positions as p').whereRaw('p.department_id = departments.id')).del();
  });
}
