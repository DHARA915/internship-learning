import fs from 'node:fs';
import path from 'node:path';
import type { Knex } from 'knex';
import { CANDIDATE_RESUME_DIR } from '../../config/uploads.js';
import { today } from '../../utils/date.js';

const RESUME_FILE = 'demo-resume.pdf';
/** The smallest PDF that opens: a one-page placeholder resume, shared by every demo candidate. */
const PDF = '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 48>>stream\nBT /F1 14 Tf 20 60 Td (Demo candidate resume) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R/Size 6>>\n%%EOF\n';

/** `base` (YYYY-MM-DD) plus/minus `days`, as YYYY-MM-DD. */
function addDays(base: string, days: number): string {
  const date = new Date(`${base}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const DEFAULT_STAGES = [
  { name: 'Applied', stage_type: 'initial', sequence: 1 },
  { name: 'Screening', stage_type: 'test', sequence: 2 },
  { name: 'Interview', stage_type: 'interview', sequence: 3 },
  { name: 'Offer', stage_type: 'offer', sequence: 4 },
  { name: 'Hired', stage_type: 'hired', sequence: 5 },
];
/** Applied → Screening → Interview → Offer → Rejected → Hired: a "Rejected" (cancelled) stage in the middle, so the reject-with-a-reason flow is there to try, alongside the ordinary moves and Hired. */
const STAGES_WITH_REJECTED = [
  { name: 'Applied', stage_type: 'initial', sequence: 1 },
  { name: 'Screening', stage_type: 'test', sequence: 2 },
  { name: 'Interview', stage_type: 'interview', sequence: 3 },
  { name: 'Offer', stage_type: 'offer', sequence: 4 },
  { name: 'Rejected', stage_type: 'cancelled', sequence: 5 },
  { name: 'Hired', stage_type: 'hired', sequence: 6 },
];

/** The employee a demo account belongs to (same lookup `06_demo_accounts.ts` uses), or undefined if that account was never seeded. */
async function employeeFor(knex: Knex, name: [string, string]): Promise<{ id: number } | undefined> {
  return knex('employees').whereRaw('lower(first_name) = ?', [name[0].toLowerCase()]).whereRaw('lower(last_name) = ?', [name[1].toLowerCase()]).first('id');
}

/**
 * Recruitment demo data (development only): 3 recruitments covering the whole Pipeline board — an open application window with a
 * full pipeline (including a "Rejected" stage and a stage a reporting manager manages, so "own" scope has something to show),
 * one with no closing date on its job and no reject stage, and one whose job's closing date has already passed (so adding a new
 * candidate there is refused, and the auto-close job closes both the job and the recruitment, while its past candidates stay
 * visible) — plus a Draft and a Closed job with no recruitment, for the Open Jobs screen's own states.
 * Written only while there are no candidates at all; `npm run db:reset-recruitment` clears the demo and writes it again.
 */
export async function seed(knex: Knex): Promise<void> {
  const already = await knex('candidates').first('id');
  if (already) return;

  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const createdBy = admin?.id ?? null;
  const department = await knex('departments').orderBy('id').first('id');
  const position = await knex('job_positions').orderBy('id').first('id');
  const manager = await employeeFor(knex, ['Daniel', 'Nguyen']); // the "manager" demo account: a reporting manager, for the Pipeline's "own" scope
  const hrExecutive = await employeeFor(knex, ['Ahmed', 'Hassan']);

  const sourceRows = await knex('recruitment_sources').select('id', 'name');
  const source = (name: string) => sourceRows.find((row) => row.name === name)?.id ?? null;
  const reasonRows = await knex('rejection_reasons').select('id', 'name');
  const reason = (name: string) => reasonRows.find((row) => row.name === name)?.id ?? null;

  fs.mkdirSync(CANDIDATE_RESUME_DIR, { recursive: true });
  fs.writeFileSync(path.join(CANDIDATE_RESUME_DIR, RESUME_FILE), PDF);
  const resumeUrl = `/uploads/candidate-resumes/${RESUME_FILE}`;

  const nextCode = async () => {
    const row = await knex('open_jobs').whereRaw("code ~ '^JOB-[0-9]+$'").max<{ max: number | null }>({ max: knex.raw('substring(code from 5)::int') }).first();
    return `JOB-${String((row?.max ?? 0) + 1).padStart(4, '0')}`;
  };
  const openJob = async (input: { title: string; employment_type: string; vacancies: number; status: string; is_published: boolean; closing_date: string | null; experience_min: number; experience_max: number | null; location: string; salaryMin?: number; salaryMax?: number }) => {
    const [row] = await knex('open_jobs').insert({
      title: input.title, code: await nextCode(), department_id: department?.id ?? null, job_position_id: position?.id ?? null, vacancies: input.vacancies, employment_type: input.employment_type,
      location: input.location, experience_min: input.experience_min, experience_max: input.experience_max, salary_min: input.salaryMin ?? null, salary_max: input.salaryMax ?? null,
      closing_date: input.closing_date, status: input.status,
      is_published: input.is_published, published_at: input.is_published ? knex.fn.now() : null, description: `Demo opening for ${input.title}.`, created_by: createdBy,
    }).returning('id');
    return row.id as number;
  };

  /** A recruitment follows its job: Open while the job is Open, Closed (with `closed_at`) otherwise. */
  const openRecruitment = async (openJobId: number, title: string, startDate: string | null, stages: typeof DEFAULT_STAGES, closed = false) => {
    const [recruitmentRow] = await knex('recruitments').insert({
      open_job_id: openJobId, title, start_date: startDate, status: closed ? 'closed' : 'open', closed_at: closed ? knex.fn.now() : null, created_by: createdBy,
    }).returning('id');
    const recruitmentId = recruitmentRow.id as number;
    const stageIds: Record<string, number> = {};
    for (const stage of stages) {
      const [stageRow] = await knex('recruitment_stages').insert({ recruitment_id: recruitmentId, name: stage.name, stage_type: stage.stage_type, sequence: stage.sequence }).returning('id');
      stageIds[stage.name] = stageRow.id as number;
    }
    return { recruitmentId, stageIds };
  };

  interface CandidateInput {
    name: string; email: string; stage: string; status: string; source?: string | null; rejectionReason?: string | null; hiredDaysAgo?: number; phone?: string;
    gender?: 'Male' | 'Female' | 'Other'; dob?: string; portfolioUrl?: string; address?: string; city?: string; state?: string; country?: string; zip?: string; referredBy?: number | null;
  }
  /** First/last name pools for generating realistic bulk candidates (e.g. to fill a stage enough to see its scrollbar), with no repeated full name across the range this seeder uses (under 60). */
  const BULK_FIRST_NAMES = ['Mia', 'Noah', 'Zara', 'Leo', 'Ivy', 'Omar', 'Lucy', 'Kai', 'Ruby', 'Theo', 'Nora', 'Eli', 'Maya', 'Jack', 'Sara', 'Finn', 'Wren', 'Hugo', 'Nina', 'Milo', 'Tara', 'Axel', 'Luna', 'Remy', 'Jade', 'Owen', 'Cleo', 'Reed', 'Skye', 'Beau'];
  const BULK_LAST_NAMES = ['Dunn', 'Ellison', 'Foster', 'Graham', 'Hale', 'Irwin', 'Jensen', 'Kerr', 'Lang', 'Moss', 'Novak', 'Ortiz', 'Pace', 'Quinn', 'Reyes', 'Shaw', 'Tate', 'Vance', 'Wade', 'Young'];
  const BULK_REASONS = ['Skills do not match the role', 'Salary expectation too high', 'Failed the technical test', 'Not a culture fit', 'Candidate withdrew'];
  const BULK_CITIES: [string, string, string][] = [
    ['Bengaluru', 'Karnataka', '560001'], ['Mumbai', 'Maharashtra', '400001'], ['Pune', 'Maharashtra', '411001'],
    ['Hyderabad', 'Telangana', '500001'], ['Chennai', 'Tamil Nadu', '600001'], ['Delhi', 'Delhi', '110001'],
  ];
  /** A plausible, deterministic phone/DOB/address for a bulk candidate — just enough for every required field to never be empty in a scrolled-through stage. */
  const bulkDetails = (index: number): Pick<CandidateInput, 'phone' | 'gender' | 'dob' | 'address' | 'city' | 'state' | 'country' | 'zip'> => {
    const [city, state, zip] = BULK_CITIES[index % BULK_CITIES.length]!;
    return {
      phone: `9${String(700000000 + index * 137).slice(0, 9)}`, gender: (['Male', 'Female', 'Other'] as const)[index % 3],
      dob: `${1988 + (index % 15)}-${String(1 + (index % 12)).padStart(2, '0')}-${String(1 + (index % 27)).padStart(2, '0')}`,
      address: `${index + 1} Residency Road`, city, state, country: 'India', zip,
    };
  };
  const bulkCandidates = (stage: string, status: string, count: number, startIndex: number, extra: (offset: number) => Partial<CandidateInput> = () => ({})): CandidateInput[] =>
    Array.from({ length: count }, (_unused, offset) => {
      const index = startIndex + offset;
      const first = BULK_FIRST_NAMES[index % BULK_FIRST_NAMES.length]!;
      const last = BULK_LAST_NAMES[index % BULK_LAST_NAMES.length]!;
      return {
        name: `${first} ${last}`, email: `${first.toLowerCase()}.${last.toLowerCase()}${index}@example.com`, stage, status,
        source: sourceRows[index % sourceRows.length]?.name ?? null, ...bulkDetails(index), ...extra(offset),
      };
    });
  const addCandidates = async (recruitmentId: number, stageIds: Record<string, number>, candidates: CandidateInput[]) => {
    for (const candidate of candidates) {
      const stageId = stageIds[candidate.stage];
      const [row] = await knex('candidates').insert({
        recruitment_id: recruitmentId, stage_id: stageId, name: candidate.name, email: candidate.email, phone: candidate.phone ?? '9000000000',
        source_id: candidate.source ? source(candidate.source) : null, resume_url: resumeUrl, status: candidate.status,
        rejection_reason_id: candidate.rejectionReason ? reason(candidate.rejectionReason) : null,
        hired_at: candidate.hiredDaysAgo !== undefined ? knex.raw(`now() - interval '${candidate.hiredDaysAgo} days'`) : null,
        gender: candidate.gender ?? 'Other', dob: candidate.dob ?? '2000-01-01', portfolio_url: candidate.portfolioUrl ?? null,
        address: candidate.address ?? 'Not provided', city: candidate.city ?? 'Not provided', state: candidate.state ?? 'Not provided',
        country: candidate.country ?? 'Not provided', zip: candidate.zip ?? '000000',
        referred_by: candidate.referredBy ?? null,
        // A careers-page application has no HR author and cannot be edited by HR; every other demo candidate was added by hand by the admin.
        applied_via: candidate.source === 'Company Careers Page' ? 'public' : 'manual',
        created_by: candidate.source === 'Company Careers Page' ? null : createdBy,
      }).returning('id');
      await knex('candidate_stage_history').insert({ candidate_id: row.id, stage_id: stageId, moved_by: createdBy });
    }
  };

  // --- Recruitment 1: Backend Engineer — open window, full pipeline with a Rejected stage, Interview managed by "manager" (own scope). ---
  const backendJobId = await openJob({ title: 'Backend Engineer', employment_type: 'full_time', vacancies: 2, status: 'open', is_published: true, closing_date: addDays(today(), 60), experience_min: 2, experience_max: 5, location: 'Remote', salaryMin: 1200000, salaryMax: 2000000 });
  const backend = await openRecruitment(backendJobId, 'Backend Engineer', addDays(today(), -20), STAGES_WITH_REJECTED);
  if (hrExecutive) await knex('recruitment_managers').insert({ recruitment_id: backend.recruitmentId, employee_id: hrExecutive.id });
  if (manager) await knex('stage_managers').insert({ stage_id: backend.stageIds.Interview, employee_id: manager.id });
  await addCandidates(backend.recruitmentId, backend.stageIds, [
    { name: 'Alice Carter', email: 'alice.carter@example.com', stage: 'Applied', status: 'applied', source: 'LinkedIn', phone: '9810000001', gender: 'Female', dob: '1996-03-12', portfolioUrl: 'https://portfolio.example.com/alice-carter', address: '221B Residency Road', city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560025' },
    { name: 'Ben Walker', email: 'ben.walker@example.com', stage: 'Screening', status: 'in_progress', source: 'Employee Referral', phone: '9810000002', gender: 'Male', dob: '1993-07-24', city: 'Pune', state: 'Maharashtra', country: 'India', referredBy: hrExecutive?.id ?? null }, // referred by the HR executive, via "Employee Referral"
    { name: 'Carla Smith', email: 'carla.smith@example.com', stage: 'Interview', status: 'in_progress', source: 'Company Careers Page', phone: '9810000003', gender: 'Female', dob: '1990-11-05', portfolioUrl: 'https://portfolio.example.com/carla-smith', city: 'Hyderabad', state: 'Telangana', country: 'India' }, // in the stage "manager" manages
    { name: 'David Kumar', email: 'david.kumar@example.com', stage: 'Offer', status: 'in_progress', source: 'Job Portal', phone: '9810000004', gender: 'Male', dob: '1989-02-18', address: '14 MG Road', city: 'Chennai', state: 'Tamil Nadu', country: 'India', zip: '600002' },
    { name: 'Elena Ruiz', email: 'elena.ruiz@example.com', stage: 'Hired', status: 'hired', source: 'LinkedIn', hiredDaysAgo: 2, phone: '9810000005', gender: 'Female', dob: '1992-09-30', portfolioUrl: 'https://portfolio.example.com/elena-ruiz', city: 'Mumbai', state: 'Maharashtra', country: 'India' },
    { name: 'Frank Osei', email: 'frank.osei@example.com', stage: 'Rejected', status: 'rejected', source: 'Campus Drive', rejectionReason: 'Failed the technical test', phone: '9810000006', gender: 'Male', dob: '2001-04-14', city: 'Delhi', state: 'Delhi', country: 'India' },
    { name: 'Grace Lin', email: 'grace.lin@example.com', stage: 'Applied', status: 'withdrawn', source: 'Employee Referral', phone: '9810000007', gender: 'Female', dob: '1995-12-08', city: 'Bengaluru', state: 'Karnataka', country: 'India', referredBy: manager?.id ?? null }, // withdrew on their own, no reject stage involved; referred by "manager"
    { name: 'Henry Park', email: 'henry.park@example.com', stage: 'Screening', status: 'in_progress', source: 'Recruitment Agency', phone: '9810000008', gender: 'Male', dob: '1994-06-21', city: 'Pune', state: 'Maharashtra', country: 'India' },
    // Bulk candidates (35 more), so Applied and every other stage has enough cards to see the column's own scrollbar: 10 more Applied, 25 more spread across the rest.
    ...bulkCandidates('Applied', 'applied', 10, 0),
    ...bulkCandidates('Screening', 'in_progress', 5, 10),
    ...bulkCandidates('Interview', 'in_progress', 5, 15),
    ...bulkCandidates('Offer', 'in_progress', 5, 20),
    ...bulkCandidates('Rejected', 'rejected', 5, 25, (offset) => ({ rejectionReason: BULK_REASONS[offset % BULK_REASONS.length] })),
    ...bulkCandidates('Hired', 'hired', 5, 30, (offset) => ({ hiredDaysAgo: offset + 1 })),
  ]);

  // --- Recruitment 2: QA Engineer — open-ended window (no closing date on its job), default pipeline (no Rejected stage), company-wide ("all") scope only. ---
  const qaJobId = await openJob({ title: 'QA Engineer', employment_type: 'full_time', vacancies: 3, status: 'open', is_published: true, closing_date: addDays(today(), 90), experience_min: 1, experience_max: 4, location: 'Bengaluru', salaryMin: 700000, salaryMax: 1200000 });
  const qa = await openRecruitment(qaJobId, 'QA Engineer', today(), DEFAULT_STAGES);
  await addCandidates(qa.recruitmentId, qa.stageIds, [
    { name: 'Maria Gomez', email: 'maria.gomez@example.com', stage: 'Applied', status: 'applied', source: 'Job Portal', phone: '9820000001', gender: 'Female', dob: '1997-01-17', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
    { name: 'Noah Bennett', email: 'noah.bennett@example.com', stage: 'Screening', status: 'in_progress', source: 'LinkedIn', phone: '9820000002', gender: 'Male', dob: '1991-08-09', portfolioUrl: 'https://portfolio.example.com/noah-bennett', city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
    { name: 'Olivia Chen', email: 'olivia.chen@example.com', stage: 'Interview', status: 'in_progress', source: 'Campus Drive', phone: '9820000003', gender: 'Female', dob: '1999-05-27', city: 'Hyderabad', state: 'Telangana', country: 'India' },
    { name: 'Priya Nair', email: 'priya.nair@example.com', stage: 'Offer', status: 'in_progress', source: 'Employee Referral', phone: '9820000004', gender: 'Female', dob: '1994-10-02', address: '7 Marine Drive', city: 'Mumbai', state: 'Maharashtra', country: 'India', zip: '400020', referredBy: hrExecutive?.id ?? null },
  ]);

  // --- Recruitment 3: Product Designer — its job's deadline passed 5 days ago, so the auto-close already closed and unpublished the job and closed this recruitment (it follows its job). Past candidates stay; set the job to Open with a new closing date to reopen both. ---
  const designJobId = await openJob({ title: 'Product Designer', employment_type: 'contract', vacancies: 1, status: 'closed', is_published: false, closing_date: addDays(today(), -5), experience_min: 3, experience_max: null, location: 'Hybrid — Bengaluru' });
  const design = await openRecruitment(designJobId, 'Product Designer', addDays(today(), -30), DEFAULT_STAGES, true);
  await addCandidates(design.recruitmentId, design.stageIds, [
    { name: 'Liam Johnson', email: 'liam.johnson@example.com', stage: 'Hired', status: 'hired', source: 'LinkedIn', hiredDaysAgo: 10, phone: '9830000001', gender: 'Male', dob: '1990-03-03', portfolioUrl: 'https://portfolio.example.com/liam-johnson', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
    { name: 'Sophia Turner', email: 'sophia.turner@example.com', stage: 'Screening', status: 'rejected', source: 'Job Portal', rejectionReason: 'Not a culture fit', phone: '9830000002', gender: 'Female', dob: '1996-12-19', city: 'Pune', state: 'Maharashtra', country: 'India' }, // rejected by editing directly, without a Rejected stage to drag into
    { name: 'Ethan Brooks', email: 'ethan.brooks@example.com', stage: 'Applied', status: 'applied', source: 'Company Careers Page', phone: '9830000003', gender: 'Male', dob: '1998-07-07', address: '9 Indiranagar', city: 'Bengaluru', state: 'Karnataka', country: 'India', zip: '560038' },
  ]);

  // --- Recruitment 4: Data Analyst — job Open but NOT published (hiring paused): off the careers page, hidden from the Recruitments tab and the Pipeline picker, HR cannot add candidates until it is published again. ---
  const analystJobId = await openJob({ title: 'Data Analyst', employment_type: 'full_time', vacancies: 1, status: 'open', is_published: false, closing_date: addDays(today(), 30), experience_min: 2, experience_max: 6, location: 'Remote', salaryMin: 900000, salaryMax: 1500000 });
  const analyst = await openRecruitment(analystJobId, 'Data Analyst', today(), DEFAULT_STAGES);
  await addCandidates(analyst.recruitmentId, analyst.stageIds, [
    { name: 'Ravi Menon', email: 'ravi.menon@example.com', stage: 'Applied', status: 'applied', source: 'Job Portal', phone: '9840000001', gender: 'Male', dob: '1995-02-11', city: 'Bengaluru', state: 'Karnataka', country: 'India' },
    { name: 'Tina Das', email: 'tina.das@example.com', stage: 'Screening', status: 'in_progress', source: 'LinkedIn', phone: '9840000002', gender: 'Female', dob: '1993-09-23', city: 'Kolkata', state: 'West Bengal', country: 'India' },
  ]);

  // --- Recruitment 5: HR Coordinator — the job was closed by hand before its deadline (so unpublished, recruitment closed). Set the job back to Open to see its recruitment reopen with it. ---
  const coordinatorJobId = await openJob({ title: 'HR Coordinator', employment_type: 'part_time', vacancies: 1, status: 'closed', is_published: false, closing_date: addDays(today(), 20), experience_min: 1, experience_max: 3, location: 'Pune' });
  const coordinator = await openRecruitment(coordinatorJobId, 'HR Coordinator', addDays(today(), -10), DEFAULT_STAGES, true);
  await addCandidates(coordinator.recruitmentId, coordinator.stageIds, [
    { name: 'Uma Kapoor', email: 'uma.kapoor@example.com', stage: 'Interview', status: 'in_progress', source: 'Employee Referral', phone: '9850000001', gender: 'Female', dob: '1992-06-05', city: 'Pune', state: 'Maharashtra', country: 'India' },
  ]);

  // --- A Draft job (never published, no recruitment) and a Closed one (closed, so unpublished), for the Open Jobs screen's other states. ---
  await openJob({ title: 'Marketing Intern', employment_type: 'intern', vacancies: 2, status: 'draft', is_published: false, closing_date: addDays(today(), 45), experience_min: 0, experience_max: 1, location: 'Mumbai' });
  await openJob({ title: 'Sales Executive', employment_type: 'full_time', vacancies: 1, status: 'closed', is_published: false, closing_date: addDays(today(), -15), experience_min: 2, experience_max: 8, location: 'Delhi' });
}
