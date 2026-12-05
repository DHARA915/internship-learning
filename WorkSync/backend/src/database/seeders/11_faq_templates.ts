import type { Knex } from 'knex';

type Template = [question: string, answer: string, tags: string[]];

/** Prewritten FAQs offered by Actions → Load FAQs, grouped by category. */
const TEMPLATES: [category: string, faqs: Template[]][] = [
  ['Employee', [
    ['How do I add a new employee?', 'Open Employee → Employees and click Create. Fill in the personal details, then the work information, and save.', ['Employee']],
    ['How can I update my personal details?', 'Open your profile and click Edit on the About tab. Some fields, like your work email, can only be changed by HR.', ['Employee', 'Profile']],
    ['What does the employee profile show?', 'Personal, work, bank and contract details, with documents, notes and a history of changes.', ['Employee', 'Profile', 'Documents']],
    ['How do I request a shift or work type change?', 'Open Employee → Shift Requests or Work Type Requests and click Create. Your reporting manager approves it.', ['Employee', 'Request', 'Shift']],
  ]],
  ['Leave', [
    ['How do I apply for leave?', 'Open Leave → My Leave Requests, click Create, choose the leave type and the dates, and submit.', ['Leave', 'Request']],
    ['Who approves my leave request?', 'Your reporting manager approves or rejects it. You get a notification either way.', ['Leave', 'Approval']],
    ['How are leave types set up?', 'HR creates leave types under Leave → Leave Types, with the number of days, carry forward and whether they are paid.', ['Leave', 'Settings']],
    ['What is compensatory leave?', 'Leave you earn for working on a holiday or weekend. HR turns it on in the leave settings.', ['Leave', 'Attendance', 'Settings']],
  ]],
  ['Attendance', [
    ['How do I check in and check out?', 'Use the check-in button at the top of the page. Your hours are counted from check-in to check-out.', ['Attendance']],
    ['Where can I see my attendance?', 'Open Attendance → My Attendance to see each day with worked hours and late or early marks.', ['Attendance', 'Employee']],
    ['How do I correct a missed check-in?', 'Create an attendance request for that day with the right times. Your reporting manager approves it.', ['Attendance', 'Request', 'Approval']],
  ]],
  ['Payroll', [
    ['Where can I find my payslips?', 'Open Payroll → Payslips. Each payslip can be viewed or downloaded as a PDF.', ['Payroll', 'Payslip']],
    ['What is a contract used for?', 'A contract holds the wage, pay frequency and working dates that payroll uses to work out pay.', ['Payroll', 'Contract']],
    ['How are allowances and deductions applied?', 'HR sets them up under Payroll. They are added to or taken from the pay of the employees they apply to.', ['Payroll', 'Allowance', 'Deduction', 'Settings', 'Tax']],
    ['Who can see salary details?', 'Only HR and payroll staff, and each employee for their own pay.', ['Payroll', 'Policy']],
  ]],
  ['Recruitment', [
    ['How do I post a new job opening?', 'Open Recruitment → Recruitments, click Create, and fill in the job position, vacancies and dates.', ['Recruitment']],
    ['How are candidates moved between stages?', 'Drag a candidate to the next stage in the pipeline, or open the candidate and change the stage.', ['Recruitment', 'Candidate', 'Pipeline']],
    ['Can candidates be onboarded after hiring?', 'Yes. Hired candidates can be moved to onboarding, where their tasks and documents are tracked.', ['Recruitment', 'Onboarding']],
  ]],
  ['Asset', [
    ['How do I request an asset?', 'Open Asset → Requests and click Create. Choose the asset category and say why you need it.', ['Asset', 'Request']],
    ['How do I return an asset?', 'Open My Assets, choose the asset and click Return. HR checks it and closes the allocation.', ['Asset']],
    ['Who can add assets?', 'HR and admin staff add assets and their categories, and allocate them to employees.', ['Asset', 'Settings']],
  ]],
  ['Onboarding', [
    ['What happens on my first day?', 'You get your login, your onboarding tasks and the documents to submit. Your manager is your first contact.', ['Onboarding', 'Employee']],
    ['How do I submit my onboarding documents?', 'Open your onboarding tasks and upload each document. HR reviews them and marks them done.', ['Onboarding', 'Documents']],
  ]],
];

/** Load FAQs templates. Added only while the table is empty. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('faq_templates').first('id')) return;
  let order = 0;
  await knex('faq_templates').insert(TEMPLATES.flatMap(([category, faqs]) =>
    faqs.map(([question, answer, tags]) => ({ category, question, answer, tags: JSON.stringify(tags), sort_order: order++ }))));
}
