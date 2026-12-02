import type { Knex } from 'knex';

const DEPARTMENTS: Record<string, string[]> = {
  Engineering: ['Software Engineer', 'Backend Engineer', 'Frontend Engineer', 'QA Engineer'],
  'Human Resources': ['HR Manager', 'HR Business Partner', 'Recruiter'],
  Sales: ['Sales Representative', 'Sales Manager', 'Business Development Manager'],
  Marketing: ['Marketing Specialist', 'Digital Marketing Specialist'],
  Finance: ['Financial Analyst', 'Accounts Payable Clerk'],
  Product: ['UX Designer', 'Product Manager'],
  'Customer Support': ['Support Team Lead', 'Support Executive'],
  Operations: ['Business Analyst', 'Operations Manager'],
  Legal: ['Compliance Officer'],
  'IT Support': ['Helpdesk Technician'],
};
const WORK_TYPES = ['Work From Office', 'Work From Home', 'Hybrid', 'Remote', 'Field Work', 'On-site (Client)'];
const EMPLOYEE_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Intern', 'Consultant', 'Temporary'];
const SHIFTS = ['Regular Shift', 'Morning Shift', 'Evening Shift', 'Night Shift', 'Flexible Shift'];
const TAGS = ['High Performer', 'New Joiner', 'Mentor', 'Remote Eligible', 'Key Resource'];

const PEOPLE: [string, string, string, string, 'Male' | 'Female'][] = [
  ['Emily', 'Carter', 'Engineering', 'Software Engineer', 'Female'], ['Daniel', 'Nguyen', 'Engineering', 'Backend Engineer', 'Male'],
  ['Priya', 'Raman', 'Engineering', 'Frontend Engineer', 'Female'], ['Marcus', 'Johnson', 'Sales', 'Sales Representative', 'Male'],
  ['Sofia', 'Hernandez', 'Sales', 'Sales Manager', 'Female'], ['Wei', 'Zhang', 'Sales', 'Business Development Manager', 'Male'],
  ['Olivia', 'Bennett', 'Human Resources', 'HR Manager', 'Female'], ['Ahmed', 'Hassan', 'Human Resources', 'HR Business Partner', 'Male'],
  ['Hannah', 'Kim', 'Human Resources', 'Recruiter', 'Female'], ['Jacob', 'Rosenberg', 'Marketing', 'Marketing Specialist', 'Male'],
  ['Aisha', 'Okafor', 'Marketing', 'Digital Marketing Specialist', 'Female'], ['Liam', "O'Connor", 'Finance', 'Financial Analyst', 'Male'],
  ['Isabella', 'Rossi', 'Finance', 'Accounts Payable Clerk', 'Female'], ['Chloe', 'Dubois', 'Product', 'UX Designer', 'Female'],
  ['Maria', 'Gonzalez', 'Customer Support', 'Support Team Lead', 'Female'], ['Grace', 'Sullivan', 'IT Support', 'Helpdesk Technician', 'Female'],
  ['Natalie', 'Cohen', 'Legal', 'Compliance Officer', 'Female'], ['Lucia', 'Fernandez', 'Operations', 'Business Analyst', 'Female'],
  ['Ethan', 'Park', 'Engineering', 'Software Engineer', 'Male'], ['Zoe', 'Anderson', 'Engineering', 'Backend Engineer', 'Female'],
  ['Samuel', 'Adeyemi', 'Engineering', 'Frontend Engineer', 'Male'], ['Mei Lin', 'Chen', 'Sales', 'Sales Representative', 'Female'],
  ['Brandon', 'Foster', 'Sales', 'Sales Manager', 'Male'], ['Fatima', 'Khan', 'Sales', 'Business Development Manager', 'Female'],
  ['Noah', 'Mitchell', 'Human Resources', 'HR Manager', 'Male'], ['Ryan', 'Patel', 'Product', 'Product Manager', 'Male'],
  ['Ava', 'Thompson', 'Customer Support', 'Support Executive', 'Female'], ['Lucas', 'Silva', 'Operations', 'Operations Manager', 'Male'],
  ['Mia', 'Wilson', 'Engineering', 'QA Engineer', 'Female'], ['James', 'Brown', 'Finance', 'Financial Analyst', 'Male'],
];

const ids = async (knex: Knex, table: string, names: string[]) => {
  await knex(table).insert(names.map((name) => ({ name }))).onConflict('name').ignore();
  const rows: { id: number; name: string }[] = await knex(table).select('id', 'name');
  return Object.fromEntries(rows.map((r) => [r.name, r.id]));
};

/** Demo employee data (idempotent: only seeds when there are no employees yet). */
export async function seed(knex: Knex): Promise<void> {
  const [row] = await knex('employees').count<{ count: string }[]>('* as count');
  if (Number(row?.count ?? 0) > 0) return;

  const company = await ids(knex, 'companies', ['My Company']);
  const dept = await ids(knex, 'departments', Object.keys(DEPARTMENTS));
  const workType = await ids(knex, 'work_types', WORK_TYPES);
  const empType = await ids(knex, 'employee_types', EMPLOYEE_TYPES);
  const shift = await ids(knex, 'shifts', SHIFTS);
  const tag = await ids(knex, 'employee_tags', TAGS);

  const position: Record<string, number> = {};
  for (const [d, list] of Object.entries(DEPARTMENTS)) {
    for (const name of list) {
      const [row] = await knex('job_positions').insert({ name, department_id: dept[d] }).returning('id');
      position[name] = row.id;
      await knex('job_roles').insert({ name, job_position_id: row.id });
    }
  }
  const roles: { id: number; job_position_id: number }[] = await knex('job_roles').select('id', 'job_position_id');
  const roleOf = Object.fromEntries(roles.map((r) => [r.job_position_id, r.id]));

  const createdIds: number[] = [];
  for (const [i, [first, last, d, pos, gender]] of PEOPLE.entries()) {
    const n = String(i + 1).padStart(4, '0');
    const slug = `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '');
    const [emp] = await knex('employees').insert({
      badge_id: `EMP${n}`, first_name: first, last_name: last, email: `${slug}@example.com`,
      phone: `+1 512 555 ${String(1000 + i * 37).slice(-4)}`, gender, country: 'United States', state: 'Texas', city: 'Austin',
      marital_status: i % 3 ? 'Single' : 'Married', experience: (i % 9) + 1, is_active: i % 11 !== 10,
    }).returning('id');
    createdIds.push(emp.id);
    await knex('employee_work_info').insert({
      employee_id: emp.id, department_id: dept[d], job_position_id: position[pos], job_role_id: roleOf[position[pos]!],
      work_type_id: workType[WORK_TYPES[i % WORK_TYPES.length]!], employee_type_id: empType[EMPLOYEE_TYPES[i % 4]!],
      shift_id: shift[SHIFTS[i % SHIFTS.length]!], company_id: company['My Company'],
      reporting_manager_id: i > 0 ? createdIds[Math.floor(i / 6)] : null, location: 'Austin, TX',
      email: `${slug}@mycompany.com`, mobile: `+1 512 555 ${String(2000 + i * 41).slice(-4)}`,
      date_joining: new Date(Date.UTC(2019 + (i % 6), i % 12, (i % 27) + 1)).toISOString().slice(0, 10),
    });
    if (i % 4 === 0) await knex('employee_work_info_tags').insert({ employee_id: emp.id, tag_id: tag[TAGS[i % TAGS.length]!] });
  }
}
