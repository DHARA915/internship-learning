import type { Knex } from 'knex';

const TAGS: [string, string][] = [['Employee', '#806d8d'], ['Request', '#c9a227'], ['Attendance', '#5b8def'], ['Leave', '#3fa37a'], ['Payroll', '#e0703c'], ['Policy', '#b05c9e']];

const CATEGORIES: [title: string, description: string, faqs: [question: string, answer: string, tags: string[]][]][] = [
  ['Employee', 'FAQs related to employee are shown here', [
    ['How to create an Employee?', 'Open Employee → Employees and click Create. Fill in the personal and work details, then save.', ['Employee']],
    ['What is the Employee Profile view used for?', 'It shows one employee\'s personal, work, bank and contract details, with notes, documents and history.', ['Employee']],
    ['How can an employee request a shift change?', 'Open Employee → Shift Requests and click Create. Your reporting manager approves the request.', ['Request', 'Employee']],
    ['What can employees find in the Policies section?', 'The company policies that are published to everyone or to your department, job position or you.', ['Policy', 'Employee']],
  ]],
  ['Leave', 'FAQs related to leave are shown here', [
    ['How do I apply for leave?', 'Open Leave → My Leave Requests, click Create, choose the leave type and dates, and submit.', ['Leave', 'Request']],
    ['Who approves my leave?', 'Your reporting manager approves or rejects leave requests.', ['Leave']],
  ]],
  ['Attendance', 'FAQs related to attendance are shown here', [
    ['What details can employees view in the Attendance tab?', 'Check-in and check-out times, worked hours and late or early marks for each day.', ['Attendance', 'Employee']],
  ]],
  ['Payroll', 'FAQs related to payroll are shown here', [
    ['Where can I see my contract?', 'Open your profile and choose the Contract tab. HR keeps it up to date.', ['Payroll']],
  ]],
];

/** Sample FAQ categories, questions and tags (development only). Added only while there are no FAQ categories. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('faq_categories').first('id')) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const adminId = admin?.id ?? null;
  for (const [name, color] of TAGS) {
    if (!(await knex('faq_tags').whereRaw('lower(name) = lower(?)', [name]).first('id'))) await knex('faq_tags').insert({ name, color });
  }
  const tagIds = Object.fromEntries(((await knex('faq_tags').select('id', 'name')) as { id: number; name: string }[]).map((tag) => [tag.name, tag.id]));
  for (const [title, description, faqs] of CATEGORIES) {
    const [{ id: categoryId }] = await knex('faq_categories').insert({ title, description, created_by: adminId }).returning('id');
    for (const [question, answer, tags] of faqs) {
      const [{ id: faqId }] = await knex('faqs').insert({ category_id: categoryId, question, answer, created_by: adminId, updated_by: adminId }).returning('id');
      await knex('faq_tag_links').insert(tags.map((tag) => ({ faq_id: faqId, tag_id: tagIds[tag] })));
    }
  }
}
