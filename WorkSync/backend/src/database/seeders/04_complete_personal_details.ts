import type { Knex } from 'knex';

const RELATIONS = ['Father', 'Mother', 'Spouse', 'Brother', 'Sister'];
const QUALIFICATIONS = ['B.Tech', 'B.Sc', 'MBA', 'B.Com', 'M.Tech', 'BBA'];

/**
 * Personal Information is now fully required. Fills only the EMPTY personal fields of existing demo employees
 * (never overwrites a value), so they can be edited and saved. Safe to run repeatedly.
 */
export async function seed(knex: Knex): Promise<void> {
  const rows = await knex('employees').select('*').orderBy('id');
  for (const [index, employee] of rows.entries()) {
    const serial = String(employee.id).padStart(3, '0');
    const fill: Record<string, unknown> = {
      address: `${100 + employee.id} Market Street`,
      city: 'Austin', country: 'United States', state: 'Texas', zip: `73${serial}`,
      dob: `${1985 + (index % 15)}-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
      qualification: QUALIFICATIONS[index % QUALIFICATIONS.length],
      experience: index % 12, children: index % 3,
      marital_status: index % 2 ? 'Married' : 'Single', gender: index % 2 ? 'Female' : 'Male',
      phone: `+1 512 555 ${String(2000 + employee.id)}`,
      emergency_contact: `+1 512 555 ${String(3000 + employee.id)}`,
      emergency_contact_name: `${employee.last_name ?? employee.first_name} Family`,
      emergency_contact_relation: RELATIONS[index % RELATIONS.length],
      last_name: 'Employee',
    };
    const patch = Object.fromEntries(Object.entries(fill).filter(([key]) => employee[key] === null || employee[key] === ''));
    // Keep country/state/city together: only fill the location if the country itself is empty.
    if (employee.country) { delete patch.country; delete patch.state; delete patch.city; }
    if (Object.keys(patch).length) await knex('employees').where({ id: employee.id }).update(patch);
  }
}
