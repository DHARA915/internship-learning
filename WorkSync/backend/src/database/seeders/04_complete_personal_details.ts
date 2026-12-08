import type { Knex } from 'knex';

const RELATIONS = ['Father', 'Mother', 'Spouse', 'Brother', 'Sister'];
const QUALIFICATIONS = ['B.Tech', 'B.Sc', 'MBA', 'B.Com', 'M.Tech', 'BBA'];

/**
 * Personal Information is now fully required. Fills only the EMPTY personal fields of existing demo employees
 * (never overwrites a value), so they can be edited and saved. Safe to run repeatedly.
 */
export async function seed(knex: Knex): Promise<void> {
  const rows = await knex('employees').select('*').orderBy('id');
  for (const [i, e] of rows.entries()) {
    const n = String(e.id).padStart(3, '0');
    const fill: Record<string, unknown> = {
      address: `${100 + e.id} Market Street`,
      city: 'Austin', country: 'United States', state: 'Texas', zip: `73${n}`,
      dob: `${1985 + (i % 15)}-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
      qualification: QUALIFICATIONS[i % QUALIFICATIONS.length],
      experience: i % 12, children: i % 3,
      marital_status: i % 2 ? 'Married' : 'Single', gender: i % 2 ? 'Female' : 'Male',
      phone: `+1 512 555 ${String(2000 + e.id)}`,
      emergency_contact: `+1 512 555 ${String(3000 + e.id)}`,
      emergency_contact_name: `${e.last_name ?? e.first_name} Family`,
      emergency_contact_relation: RELATIONS[i % RELATIONS.length],
      last_name: 'Employee',
    };
    const patch = Object.fromEntries(Object.entries(fill).filter(([key]) => e[key] === null || e[key] === ''));
    // Keep country/state/city together: only fill the location if the country itself is empty.
    if (e.country) { delete patch.country; delete patch.state; delete patch.city; }
    if (Object.keys(patch).length) await knex('employees').where({ id: e.id }).update(patch);
  }
}
