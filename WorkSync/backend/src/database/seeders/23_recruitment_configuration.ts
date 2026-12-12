import type { Knex } from 'knex';

const SOURCES = ['LinkedIn', 'Company Careers Page', 'Employee Referral', 'Job Portal', 'Campus Drive', 'Recruitment Agency'];
const REJECTION_REASONS = ['Skills do not match the role', 'Salary expectation too high', 'Failed the technical test', 'Not a culture fit', 'Candidate withdrew', 'Position filled'];
const STAGES = [
  { name: 'Applied', stage_type: 'initial', sequence: 1 },
  { name: 'Screening', stage_type: 'test', sequence: 2 },
  { name: 'Interview', stage_type: 'interview', sequence: 3 },
  { name: 'Offer', stage_type: 'offer', sequence: 4 },
  { name: 'Hired', stage_type: 'hired', sequence: 5 },
];

/** Standard recruitment configuration (development only). A name that already exists (capitals ignored) is left as it is, so ones added in the app are never touched; stage templates are written only while there are none. */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const createdBy = admin?.id ?? null;
  for (const [table, names] of [['recruitment_sources', SOURCES], ['rejection_reasons', REJECTION_REASONS]] as const) {
    for (const name of names) {
      const exists = await knex(table).whereRaw('lower(name) = lower(?)', [name]).first('id');
      if (!exists) await knex(table).insert({ name, created_by: createdBy });
    }
  }
  const stages = await knex('stage_templates').first('id');
  if (!stages) await knex('stage_templates').insert(STAGES.map((stage) => ({ ...stage, created_by: createdBy })));
}
