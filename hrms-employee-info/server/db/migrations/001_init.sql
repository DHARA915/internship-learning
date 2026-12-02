-- Operations > Employee Information schema

CREATE TABLE IF NOT EXISTS departments (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(100) NOT NULL UNIQUE,
  mail_alias       VARCHAR(150),
  parent_id        INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  added_by         VARCHAR(100) NOT NULL DEFAULT 'Admin',
  added_time       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  modified_by      VARCHAR(100) NOT NULL DEFAULT 'Admin',
  modified_time    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS designations (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(100) NOT NULL UNIQUE,
  mail_alias       VARCHAR(150),
  added_by         VARCHAR(100) NOT NULL DEFAULT 'Admin',
  added_time       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  modified_by      VARCHAR(100) NOT NULL DEFAULT 'Admin',
  modified_time    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS locations (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(100) NOT NULL UNIQUE,
  mail_alias       VARCHAR(150),
  added_by         VARCHAR(100) NOT NULL DEFAULT 'Admin',
  added_time       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  modified_by      VARCHAR(100) NOT NULL DEFAULT 'Admin',
  modified_time    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS employees (
  id                   SERIAL PRIMARY KEY,
  -- Basic information
  employee_id          VARCHAR(30)  NOT NULL UNIQUE,
  first_name           VARCHAR(100) NOT NULL,
  last_name            VARCHAR(100) NOT NULL,
  nick_name            VARCHAR(100),
  email                VARCHAR(150) NOT NULL UNIQUE,
  -- Work information
  department_id        INTEGER REFERENCES departments(id)  ON DELETE RESTRICT,
  location_id          INTEGER REFERENCES locations(id)    ON DELETE RESTRICT,
  designation_id       INTEGER REFERENCES designations(id) ON DELETE RESTRICT,
  role                 VARCHAR(30),
  employment_type      VARCHAR(30),
  employee_status      VARCHAR(30) NOT NULL DEFAULT 'Active',
  source_of_hire       VARCHAR(30),
  date_of_joining      DATE,
  -- Hierarchy
  reporting_manager_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
  -- Personal details
  date_of_birth        DATE,
  gender               VARCHAR(20),
  marital_status       VARCHAR(20),
  about_me             TEXT,
  expertise            TEXT,
  -- Identity information
  uan                  VARCHAR(20),
  pan                  VARCHAR(20),
  aadhaar              VARCHAR(20),
  -- Contact details
  work_phone           VARCHAR(30),
  extension            VARCHAR(10),
  seating_location     VARCHAR(100),
  tags                 VARCHAR(255),
  personal_mobile      VARCHAR(30),
  personal_email       VARCHAR(150),
  present_address      TEXT,
  permanent_address    TEXT,
  -- Separation
  date_of_exit         DATE,
  -- System fields
  added_by             VARCHAR(100) NOT NULL DEFAULT 'Admin',
  added_time           TIMESTAMPTZ  NOT NULL DEFAULT now(),
  modified_by          VARCHAR(100) NOT NULL DEFAULT 'Admin',
  modified_time        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT chk_manager_not_self CHECK (reporting_manager_id IS NULL OR reporting_manager_id <> id),
  CONSTRAINT chk_exit_after_join  CHECK (date_of_exit IS NULL OR date_of_joining IS NULL OR date_of_exit >= date_of_joining)
);

CREATE INDEX IF NOT EXISTS idx_employees_department  ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_designation ON employees(designation_id);
CREATE INDEX IF NOT EXISTS idx_employees_location    ON employees(location_id);
CREATE INDEX IF NOT EXISTS idx_employees_manager     ON employees(reporting_manager_id);
CREATE INDEX IF NOT EXISTS idx_employees_status      ON employees(employee_status);

-- Tabular sections
CREATE TABLE IF NOT EXISTS employee_work_experience (
  id               SERIAL PRIMARY KEY,
  employee_pk      INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  company_name     VARCHAR(150),
  job_title        VARCHAR(150),
  from_date        DATE,
  to_date          DATE,
  job_description  TEXT,
  relevant         BOOLEAN NOT NULL DEFAULT false,
  sort_order       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS employee_education (
  id                  SERIAL PRIMARY KEY,
  employee_pk         INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  institute_name      VARCHAR(150),
  degree              VARCHAR(150),
  specialization      VARCHAR(150),
  date_of_completion  DATE,
  sort_order          INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS employee_dependents (
  id               SERIAL PRIMARY KEY,
  employee_pk      INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  name             VARCHAR(150),
  relationship     VARCHAR(30),
  date_of_birth    DATE,
  sort_order       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_work_exp_emp  ON employee_work_experience(employee_pk);
CREATE INDEX IF NOT EXISTS idx_education_emp ON employee_education(employee_pk);
CREATE INDEX IF NOT EXISTS idx_dependents_emp ON employee_dependents(employee_pk);
