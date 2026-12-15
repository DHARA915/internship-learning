import type { Knex } from 'knex';

const SKILL_ZONES = [
  'Java Developers', 'Python Developers', 'JavaScript Developers', 'React Developers', 'Node.js Developers', 'Angular Developers',
  'Full Stack Developers', 'Backend Developers', 'Frontend Developers', 'Mobile App Developers', 'iOS Developers', 'Android Developers',
  'DevOps Engineers', 'Cloud Engineers', 'Data Engineers', 'Data Scientists', 'Machine Learning Engineers', 'QA Engineers',
  'Automation Testers', 'UI Designers', 'UX Designers', 'Product Designers', 'Graphic Designers', 'Product Managers',
  'Project Managers', 'Scrum Masters', 'Business Analysts', 'HR Executives', 'Technical Recruiters', 'Sales Executives',
  'Digital Marketers', 'Content Writers', 'Finance Analysts', 'Accountants', 'Network Administrators', 'Database Administrators',
  'Security Engineers', 'Customer Support Executives',
];

/** 30-40 Skill Zone pools (candidates kept for later roles), development only. A name that already exists (capitals ignored) is left as it is, so ones added in the app are never touched. */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const createdBy = admin?.id ?? null;
  for (const name of SKILL_ZONES) {
    const exists = await knex('skill_zones').whereRaw('lower(name) = lower(?)', [name]).first('id');
    if (!exists) await knex('skill_zones').insert({ name, created_by: createdBy });
  }
}
