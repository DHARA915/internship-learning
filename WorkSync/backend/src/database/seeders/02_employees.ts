import type { Knex } from 'knex';
import { applySampleOrg } from '../sample-org.js';

const WORK_TYPES = ['Work From Office', 'Work From Home', 'Hybrid', 'Remote', 'Field Work', 'On-site (Client)'];
const EMPLOYEE_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Intern', 'Consultant', 'Temporary'];
const SHIFTS = ['Regular Shift', 'Morning Shift', 'Evening Shift', 'Night Shift', 'Flexible Shift'];
const TAGS = ['High Performer', 'New Joiner', 'Mentor', 'Remote Eligible', 'Key Resource'];

const PEOPLE: [string, string, 'Male' | 'Female'][] = [
  ['Emily', 'Carter', 'Female'], ['Daniel', 'Nguyen', 'Male'],
  ['Priya', 'Raman', 'Female'], ['Marcus', 'Johnson', 'Male'],
  ['Sofia', 'Hernandez', 'Female'], ['Wei', 'Zhang', 'Male'],
  ['Olivia', 'Bennett', 'Female'], ['Ahmed', 'Hassan', 'Male'],
  ['Hannah', 'Kim', 'Female'], ['Jacob', 'Rosenberg', 'Male'],
  ['Aisha', 'Okafor', 'Female'], ['Liam', "O'Connor", 'Male'],
  ['Isabella', 'Rossi', 'Female'], ['Chloe', 'Dubois', 'Female'],
  ['Maria', 'Gonzalez', 'Female'], ['Grace', 'Sullivan', 'Female'],
  ['Natalie', 'Cohen', 'Female'], ['Lucia', 'Fernandez', 'Female'],
  ['Ethan', 'Park', 'Male'], ['Zoe', 'Anderson', 'Female'],
  ['Samuel', 'Adeyemi', 'Male'], ['Mei Lin', 'Chen', 'Female'],
  ['Brandon', 'Foster', 'Male'], ['Fatima', 'Khan', 'Female'],
  ['Noah', 'Mitchell', 'Male'], ['Ryan', 'Patel', 'Male'],
  ['Ava', 'Thompson', 'Female'], ['Lucas', 'Silva', 'Male'],
  ['Mia', 'Wilson', 'Female'], ['James', 'Brown', 'Male'],
  ['Dhruv', 'Patel', 'Male'],
];

const ids = async (knex: Knex, table: string, names: string[]) => {
  await knex(table).insert(names.map((name) => ({ name }))).onConflict('name').ignore();
  const rows: { id: number; name: string }[] = await knex(table).select('id', 'name');
  return Object.fromEntries(rows.map((row) => [row.name, row.id]));
};

/** Demo employee data (idempotent: only seeds when there are no employees yet). Departments, positions,
 *  roles and reporting lines come from the sample organization in ../sample-org. */
export async function seed(knex: Knex): Promise<void> {
  const [row] = await knex('employees').count<{ count: string }[]>('* as count');
  if (Number(row?.count ?? 0) > 0) return;

  // Companies are unique by lower(name) (an index, not a constraint), so no onConflict here.
  const company = (await knex('companies').first('id')) ?? (await knex('companies').insert({ name: 'My Company', is_hq: true }).returning('id'))[0];
  const workType = await ids(knex, 'work_types', WORK_TYPES);
  const empType = await ids(knex, 'employee_types', EMPLOYEE_TYPES);
  const shift = await ids(knex, 'shifts', SHIFTS);
  const tag = await ids(knex, 'employee_tags', TAGS);

  for (const [index, [first, last, gender]] of PEOPLE.entries()) {
    const serial = String(index + 1).padStart(4, '0');
    const slug = `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '');
    const [emp] = await knex('employees').insert({
      badge_id: `EMP${serial}`, first_name: first, last_name: last, email: `${slug}@example.com`,
      phone: `+1 512 555 ${String(1000 + index * 37).slice(-4)}`, gender, country: 'United States', state: 'Texas', city: 'Austin',
      marital_status: index % 3 ? 'Single' : 'Married', experience: (index % 9) + 1, is_active: index % 11 !== 10,
    }).returning('id');
    await knex('employee_work_info').insert({
      employee_id: emp.id,
      work_type_id: workType[WORK_TYPES[index % WORK_TYPES.length]!], employee_type_id: empType[EMPLOYEE_TYPES[index % 4]!],
      shift_id: shift[SHIFTS[index % SHIFTS.length]!], company_id: company.id,
      location: 'Austin, TX',
      email: `${slug}@mycompany.com`, mobile: `+1 512 555 ${String(2000 + index * 41).slice(-4)}`,
      date_joining: new Date(Date.UTC(2019 + (index % 6), index % 12, (index % 27) + 1)).toISOString().slice(0, 10),
    });
    if (index % 4 === 0) await knex('employee_work_info_tags').insert({ employee_id: emp.id, tag_id: tag[TAGS[index % TAGS.length]!] });
  }
  await applySampleOrg(knex);
}
