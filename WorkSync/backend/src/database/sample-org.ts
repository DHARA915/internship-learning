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

/** Login-independent way to find a sample employee when their badge number was changed (email user part). */
const SAMPLE_EMAILS: Record<string, string> = {
  EMP0001: 'emily.carter@example.com', EMP0002: 'daniel.nguyen@example.com', EMP0003: 'priya.raman@example.com',
  EMP0004: 'marcus.johnson@example.com', EMP0005: 'sofia.hernandez@example.com', EMP0006: 'wei.zhang@example.com',
  EMP0007: 'olivia.bennett@example.com', EMP0008: 'ahmed.hassan@example.com', EMP0009: 'hannah.kim@example.com',
  EMP0010: 'jacob.rosenberg@example.com', EMP0011: 'aisha.okafor@example.com', EMP0012: 'liam.oconnor@example.com',
  EMP0013: 'isabella.rossi@example.com', EMP0014: 'chloe.dubois@example.com', EMP0015: 'maria.gonzalez@example.com',
  EMP0016: 'grace.sullivan@example.com', EMP0017: 'natalie.cohen@example.com', EMP0018: 'lucia.fernandez@example.com',
  EMP0019: 'ethan.park@example.com', EMP0020: 'zoe.anderson@example.com', EMP0021: 'samuel.adeyemi@example.com',
  EMP0022: 'meilin.chen@example.com', EMP0023: 'brandon.foster@example.com', EMP0024: 'fatima.khan@example.com',
  EMP0025: 'noah.mitchell@example.com', EMP0026: 'ryan.patel@example.com', EMP0027: 'ava.thompson@example.com',
  EMP0028: 'lucas.silva@example.com', EMP0029: 'mia.wilson@example.com', EMP0030: 'james.brown@example.com',
  EMP0031: 'dhruv.patel@example.com',
};

const MARKER = ['Engineering', 'Software Development'] as const;

/**
 * True once the sample organization has been applied: its marker position exists and the CEO
 * (EMP0001) exists and has a team. A database where the CEO was deleted or has nobody under them is fixed again.
 */
export async function sampleOrgApplied(knex: Knex): Promise<boolean> {
  const marker = await knex('job_positions as p').join('departments as d', 'd.id', 'p.department_id')
    .whereRaw('lower(d.name) = lower(?) and lower(p.name) = lower(?)', MARKER).first('p.id');
  if (!marker) return false;
  const ids = await sampleEmployeeIds(knex);
  return !!ids.EMP0001 && !!(await knex('employee_work_info').where({ reporting_manager_id: ids.EMP0001 }).first('employee_id'));
}

/**
 * badge → employee id for the sample people. Each is found by name (first.last, as in their sample
 * email), then by email, then by badge, so a database with renumbered badges or other emails still matches.
 */
async function sampleEmployeeIds(knex: Knex): Promise<Record<string, number>> {
  const slug = (value: string | null | undefined) => (value ?? '').toLowerCase().split('@')[0]!.replace(/[^a-z.]/g, '');
  const rows: { id: number; badge_id: string | null; email: string | null; first_name: string; last_name: string | null }[] =
    await knex('employees').select('id', 'badge_id', 'email', 'first_name', 'last_name').orderBy('id');
  const ids: Record<string, number> = {};
  for (const badge of Object.keys(SAMPLE_ASSIGNMENTS)) {
    const want = slug(SAMPLE_EMAILS[badge]);
    const hit = rows.find((row) => slug(`${row.first_name}.${row.last_name ?? ''}`) === want)
      ?? rows.find((row) => slug(row.email) === want) ?? rows.find((row) => row.badge_id === badge);
    if (hit) ids[badge] = hit.id;
  }
  return ids;
}

/**
 * The CEO is the top of the sample hierarchy, so if she was deleted she is added back
 * (Emily Carter; badge EMP0001 and her sample email when they are free). Nobody else is recreated.
 */
async function ensureCeo(trx: Knex.Transaction) {
  if ((await sampleEmployeeIds(trx)).EMP0001) return;
  const free = async (col: string, value: string) => !(await trx('employees').whereRaw(`lower(${col}) = lower(?)`, [value]).first('id'));
  const badge = (await free('badge_id', 'EMP0001')) ? 'EMP0001' : null;
  const email = (await free('email', SAMPLE_EMAILS.EMP0001!)) ? SAMPLE_EMAILS.EMP0001! : null;
  const [emp] = await trx('employees').insert({
    badge_id: badge, first_name: 'Emily', last_name: 'Carter', email, phone: '+1 512 555 1000', gender: 'Female',
    address: '101 Market Street', country: 'United States', state: 'Texas', city: 'Austin', zip: '73001', dob: '1985-01-01',
    qualification: 'B.Tech', experience: 1, marital_status: 'Married', children: 0,
    emergency_contact: '+1 512 555 3001', emergency_contact_name: 'Carter Family', emergency_contact_relation: 'Father', is_active: true,
  }).returning('id');
  const company = await trx('companies').orderBy([{ column: 'is_hq', order: 'desc' }, 'id']).first('id');
  await trx('employee_work_info').insert({
    employee_id: emp.id, company_id: company?.id ?? null, location: 'Austin, TX',
    email: 'emily.carter@mycompany.com', mobile: '+1 512 555 2000', date_joining: '2019-01-01',
  });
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
    await ensureCeo(trx);
    const dept: Record<string, number> = {};
    const pos: Record<string, number> = {};
    const role: Record<string, number> = {};
    for (const [department, positions] of Object.entries(SAMPLE_ORG)) {
      dept[department] = await findOrCreate(trx, 'departments', {}, department);
      for (const [position, roles] of Object.entries(positions)) {
        pos[`${department}/${position}`] = await findOrCreate(trx, 'job_positions', { department_id: dept[department] }, position);
        for (const currentRole of roles) role[`${department}/${position}/${currentRole}`] = await findOrCreate(trx, 'job_roles', { job_position_id: pos[`${department}/${position}`] }, currentRole);
      }
    }

    const idOf = await sampleEmployeeIds(trx);
    const missing = Object.keys(SAMPLE_ASSIGNMENTS).filter((badge) => !idOf[badge]);
    // eslint-disable-next-line no-console -- seeder output
    if (missing.length) console.warn(`Sample organization: no employee found for ${missing.join(', ')} (matched by name, email, then badge).`);
    // A missing sample manager is skipped: the person reports to the next one up who exists.
    const managerOf = (badge: string | null): number | null => {
      for (let currentBadge = badge, hops = 0; currentBadge && hops < 10; currentBadge = SAMPLE_ASSIGNMENTS[currentBadge]?.[3] ?? null, hops++) if (idOf[currentBadge]) return idOf[currentBadge]!;
      return null;
    };
    for (const [badge, [department, position, currentRole, manager]] of Object.entries(SAMPLE_ASSIGNMENTS)) {
      const id = idOf[badge];
      if (!id) continue;
      const org = { department_id: dept[department], job_position_id: pos[`${department}/${position}`], job_role_id: role[`${department}/${position}/${currentRole}`] };
      await trx('employee_work_info').where({ employee_id: id }).update({ ...org, reporting_manager_id: managerOf(manager) });
      await trx('employee_contracts').where({ employee_id: id }).update(org);
      if (position.endsWith('Management') || position === 'Executive Leadership') await trx('departments').where({ id: dept[department] }).update({ manager_id: id });
    }

    // Remove what the old structure left behind, but only when nothing points at it.
    const used = (col: string) => trx('employee_work_info').whereNotNull(col).select(col)
      .union((queryBuilder) => queryBuilder.from('employee_contracts').whereNotNull(col).select(col));
    await trx('job_roles').whereNotIn('id', Object.values(role)).whereNotIn('id', used('job_role_id')).del();
    await trx('job_positions').whereNotIn('id', Object.values(pos)).whereNotIn('id', used('job_position_id'))
      .whereNotExists(trx('job_roles as r').whereRaw('r.job_position_id = job_positions.id')).del();
    await trx('departments').whereNotIn('id', Object.values(dept)).whereNotIn('id', used('department_id'))
      .whereNotExists(trx('job_positions as p').whereRaw('p.department_id = departments.id')).del();
  });
}
