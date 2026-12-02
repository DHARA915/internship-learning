// Seeds sample departments, designations, locations and employees (fictional data).
import { pool, withTransaction } from './db.js';
import { migrate } from './migrate.js';

const departments = ['Management', 'Engineering', 'Human Resources', 'Finance', 'Marketing', 'Sales', 'Support', 'Quality Assurance'];
const designations = ['CEO', 'Director', 'Manager', 'Team Lead', 'Senior Software Engineer', 'Software Engineer',
  'HR Executive', 'Accountant', 'Marketing Executive', 'Sales Executive', 'Support Engineer', 'QA Engineer', 'Intern'];
const locations = ['Ahmedabad', 'Bengaluru', 'Mumbai', 'Pune', 'Remote'];

// [first, last, dept, designation, location, role, type, status, source, gender, marital, joining, dob, managerIndex]
type Person = [string, string, string, string, string, string, string, string, string, string, string, string, string, number | null];
const people: Person[] = [
  ['Aarav', 'Mehta', 'Management', 'CEO', 'Ahmedabad', 'Admin', 'Permanent', 'Active', 'Direct', 'Male', 'Married', '2015-04-01', '1978-06-12', null],
  ['Priya', 'Shah', 'Engineering', 'Director', 'Bengaluru', 'Director', 'Permanent', 'Active', 'Referral', 'Female', 'Married', '2016-07-15', '1982-02-20', 0],
  ['Rohan', 'Iyer', 'Human Resources', 'Manager', 'Ahmedabad', 'Manager', 'Permanent', 'Active', 'Web', 'Male', 'Married', '2017-01-09', '1985-11-03', 0],
  ['Neha', 'Kulkarni', 'Finance', 'Manager', 'Mumbai', 'Manager', 'Permanent', 'Active', 'Direct', 'Female', 'Single', '2017-08-21', '1987-09-14', 0],
  ['Vikram', 'Rao', 'Engineering', 'Team Lead', 'Bengaluru', 'Team Incharge', 'Permanent', 'Active', 'Referral', 'Male', 'Married', '2018-03-12', '1988-04-25', 1],
  ['Ananya', 'Desai', 'Engineering', 'Senior Software Engineer', 'Bengaluru', 'Team Member', 'Permanent', 'Active', 'Web', 'Female', 'Single', '2019-06-03', '1993-12-01', 4],
  ['Karan', 'Patel', 'Engineering', 'Software Engineer', 'Pune', 'Team Member', 'Permanent', 'Active', 'Newspaper', 'Male', 'Single', '2021-02-15', '1997-07-19', 4],
  ['Sneha', 'Joshi', 'Engineering', 'Software Engineer', 'Remote', 'Team Member', 'On Contract', 'Active', 'Web', 'Female', 'Single', '2022-09-01', '1998-03-08', 4],
  ['Arjun', 'Nair', 'Quality Assurance', 'QA Engineer', 'Pune', 'Team Member', 'Permanent', 'Active', 'Referral', 'Male', 'Married', '2020-11-23', '1994-05-30', 1],
  ['Diya', 'Verma', 'Human Resources', 'HR Executive', 'Ahmedabad', 'Team Member', 'Permanent', 'Active', 'Advertisement', 'Female', 'Single', '2021-05-10', '1996-10-11', 2],
  ['Ishaan', 'Gupta', 'Finance', 'Accountant', 'Mumbai', 'Team Member', 'Permanent', 'Active', 'Direct', 'Male', 'Married', '2019-12-02', '1991-01-27', 3],
  ['Kavya', 'Reddy', 'Marketing', 'Manager', 'Mumbai', 'Manager', 'Permanent', 'Active', 'Referral', 'Female', 'Married', '2018-10-08', '1989-08-16', 0],
  ['Aditya', 'Singh', 'Marketing', 'Marketing Executive', 'Mumbai', 'Team Member', 'Temporary', 'Active', 'Web', 'Male', 'Single', '2023-01-16', '1999-02-04', 11],
  ['Meera', 'Pillai', 'Sales', 'Manager', 'Bengaluru', 'Manager', 'Permanent', 'Active', 'Direct', 'Female', 'Married', '2017-05-29', '1986-06-22', 0],
  ['Rahul', 'Chopra', 'Sales', 'Sales Executive', 'Ahmedabad', 'Team Member', 'Permanent', 'Resigned', 'Newspaper', 'Male', 'Single', '2020-03-02', '1995-09-09', 13],
  ['Pooja', 'Bhatt', 'Sales', 'Sales Executive', 'Ahmedabad', 'Team Member', 'Permanent', 'Active', 'Referral', 'Female', 'Married', '2021-08-18', '1994-12-29', 13],
  ['Siddharth', 'Kapoor', 'Support', 'Team Lead', 'Pune', 'Team Incharge', 'Permanent', 'Active', 'Web', 'Male', 'Married', '2018-07-30', '1990-03-17', 1],
  ['Tanvi', 'Malhotra', 'Support', 'Support Engineer', 'Remote', 'Team Member', 'On Contract', 'Active', 'Web', 'Female', 'Single', '2022-04-11', '1997-11-05', 16],
  ['Yash', 'Trivedi', 'Support', 'Support Engineer', 'Pune', 'Team Member', 'Permanent', 'Terminated', 'Advertisement', 'Male', 'Single', '2020-06-22', '1996-04-14', 16],
  ['Riya', 'Agarwal', 'Engineering', 'Intern', 'Bengaluru', 'Team Member', 'Trainee', 'Active', 'Web', 'Female', 'Single', '2026-11-10', '2003-07-07', 5],
  ['Harsh', 'Pandya', 'Quality Assurance', 'QA Engineer', 'Ahmedabad', 'Team Member', 'Permanent', 'Active', 'Direct', 'Male', 'Married', '2019-09-16', '1992-08-02', 8],
  ['Nisha', 'Saxena', 'Engineering', 'Senior Software Engineer', 'Remote', 'Team Member', 'Permanent', 'Active', 'Referral', 'Female', 'Married', '2018-12-03', '1990-10-23', 4],
  ['Manav', 'Sharma', 'Finance', 'Accountant', 'Mumbai', 'Team Member', 'Temporary', 'Active', 'Newspaper', 'Male', 'Single', '2024-02-05', '2000-01-18', 3],
  ['Aisha', 'Khan', 'Human Resources', 'HR Executive', 'Bengaluru', 'Team Member', 'Permanent', 'Active', 'Web', 'Female', 'Single', '2025-07-21', '1998-06-26', 2],
  ['Dev', 'Choudhary', 'Engineering', 'Software Engineer', 'Pune', 'Team Member', 'Permanent', 'Active', 'Referral', 'Male', 'Single', '2026-11-24', '1999-05-13', 4],
];

async function seed() {
  await migrate();
  await withTransaction(async (c) => {
    await c.query('TRUNCATE employee_work_experience, employee_education, employee_dependents, employees, departments, designations, locations RESTART IDENTITY CASCADE');
    const ids: Record<'dept' | 'desig' | 'loc', Record<string, number>> = { dept: {}, desig: {}, loc: {} };
    for (const n of departments) {
      const { rows } = await c.query('INSERT INTO departments(name, mail_alias) VALUES ($1,$2) RETURNING id',
        [n, `${n.toLowerCase().replace(/\s+/g, '.')}@peoplehub.example`]);
      ids.dept[n] = rows[0].id;
    }
    for (const n of designations) ids.desig[n] = (await c.query('INSERT INTO designations(name) VALUES ($1) RETURNING id', [n])).rows[0].id;
    for (const n of locations) ids.loc[n] = (await c.query('INSERT INTO locations(name) VALUES ($1) RETURNING id', [n])).rows[0].id;

    const empIds: number[] = [];
    for (const [i, p] of people.entries()) {
      const [first, last, dept, desig, loc, role, type, status, source, gender, marital, doj, dob, mgr] = p;
      const exit = status === 'Active' ? null : '2025-03-31';
      const { rows } = await c.query(`INSERT INTO employees
        (employee_id, first_name, last_name, email, department_id, designation_id, location_id, role, employment_type,
         employee_status, source_of_hire, gender, marital_status, date_of_joining, date_of_birth, reporting_manager_id,
         work_phone, extension, seating_location, personal_mobile, date_of_exit, about_me)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) RETURNING id`,
        [`EMP${String(i + 1).padStart(3, '0')}`, first, last, `${first}.${last}@peoplehub.example`.toLowerCase(),
          ids.dept[dept], ids.desig[desig], ids.loc[loc], role, type, status, source, gender, marital, doj, dob,
          mgr === null ? null : empIds[mgr], `+91 79${String(40000000 + i * 1371).slice(0, 8)}`, String(100 + i),
          `Floor ${1 + (i % 4)} - Desk ${10 + i}`, `+91 98${String(25000000 + i * 4211).slice(0, 8)}`, exit,
          `${desig} in the ${dept} team.`]);
      empIds.push(rows[0].id);
    }
    // A few tabular-section rows
    await c.query(`INSERT INTO employee_work_experience (employee_pk, company_name, job_title, from_date, to_date, job_description, relevant)
      VALUES ($1,'Acme Software','Software Engineer','2014-06-01','2018-02-28','Backend services',true),
             ($2,'Globex Systems','Junior Developer','2016-07-01','2019-05-31','Web development',true)`, [empIds[4], empIds[5]]);
    await c.query(`INSERT INTO employee_education (employee_pk, institute_name, degree, specialization, date_of_completion)
      VALUES ($1,'Gujarat University','B.E.','Computer Engineering','2010-05-31'),
             ($2,'Pune University','B.Tech','Information Technology','2015-06-30')`, [empIds[4], empIds[5]]);
    await c.query(`INSERT INTO employee_dependents (employee_pk, name, relationship, date_of_birth)
      VALUES ($1,'Asha Rao','Spouse','1989-03-10')`, [empIds[4]]);
  });
  console.log(`Seeded ${people.length} employees`);
}

seed().then(() => pool.end()).catch((err) => { console.error(err); process.exit(1); });
