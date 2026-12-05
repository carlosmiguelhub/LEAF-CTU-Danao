-- LEAF core records: colleges, people, classes, accounts, logs.
-- Every table gets RLS with no policies in 20261205000004_security.sql: only the server (service role) reads or writes.

create type term as enum ('1st', '2nd', 'summer');

-- ---------------------------------------------------------------------------------------------------------------
-- Academic structure
-- ---------------------------------------------------------------------------------------------------------------

create table colleges (
  id smallserial primary key,
  code text not null unique check (code ~ '^[A-Z]{2,10}$'),   -- COT, CME, COE, CEAS
  name text not null
);

create table programs (
  id smallserial primary key,
  college_id smallint not null references colleges,
  code text not null unique,                                    -- BSIT, BIT-ELX
  name text not null
);
create index on programs (college_id);

create table semesters (
  id serial primary key,
  academic_year text not null check (academic_year ~ '^[0-9]{4}-[0-9]{4}$'),   -- 2026-2027
  term term not null,
  is_current boolean not null default false,
  unique (academic_year, term)
);
create unique index semesters_one_current on semesters (is_current) where is_current;

create table instructors (
  id serial primary key,
  college_id smallint not null references colleges,
  last_name text not null check (btrim(last_name) <> ''),
  first_name text not null check (btrim(first_name) <> ''),
  middle_initial text check (char_length(middle_initial) <= 3),
  academic_rank text,                                           -- INSTRUCTOR I, ASST PROF II, ...
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, last_name, first_name)
);

create table subjects (
  id serial primary key,
  college_id smallint not null references colleges,
  course_code text not null check (btrim(course_code) <> ''),   -- IT 314 (lecture + lab = one class for now)
  title text not null,
  units numeric(3, 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, course_code)
);

create table sections (
  id serial primary key,
  semester_id int not null references semesters,
  college_id smallint not null references colleges,
  program_id smallint not null references programs,
  year_level smallint not null check (year_level between 1 and 6),
  block text not null check (block ~ '^[A-Z0-9]{1,4}$'),        -- A, 2K
  shift text not null default 'Day' check (shift in ('Day', 'Night')),
  code text not null,                                           -- "BSIT 3A Day", kept by sections_code trigger
  unique (semester_id, program_id, year_level, block, shift)
);
create index on sections (semester_id, college_id);

-- The thing being rated: one instructor teaching one subject to one section in one semester.
create table classes (
  id serial primary key,
  semester_id int not null references semesters,
  instructor_id int not null references instructors,
  subject_id int not null references subjects,
  section_id int not null references sections,
  unique (semester_id, instructor_id, subject_id, section_id)
);
create index on classes (section_id);
create index on classes (instructor_id);

-- ---------------------------------------------------------------------------------------------------------------
-- Students (custom sign-in, not Supabase Auth)
-- ---------------------------------------------------------------------------------------------------------------

create table students (
  id serial primary key,
  student_id text not null unique check (student_id ~ '^[0-9]{7}$'),
  last_name text not null check (btrim(last_name) <> ''),
  first_name text not null check (btrim(first_name) <> ''),
  middle_initial text check (char_length(middle_initial) <= 3),
  suffix text check (char_length(suffix) <= 5),                 -- JR, III
  college_id smallint not null references colleges,
  birthdate_hash text,                                          -- HMAC-SHA256 with BIRTHDATE_PEPPER; never the date
  password_hash text,                                           -- null until the account is claimed
  claimed_at timestamptz,
  consent_at timestamptz,                                       -- agreed to the privacy notice
  session_version int not null default 0,                       -- bumped on logout / reset; kills old cookies
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((password_hash is null) = (claimed_at is null))
);

create table student_sections (
  student_id int not null references students on delete cascade,
  section_id int not null references sections on delete cascade,
  primary key (student_id, section_id)
);
create index on student_sections (section_id);

-- Who rates which class. Block-section students get every class of their section; irregulars come from class lists.
create table enrolments (
  id serial primary key,
  student_id int not null references students on delete cascade,
  class_id int not null references classes on delete cascade,
  unique (student_id, class_id)
);
create index on enrolments (class_id);

-- ---------------------------------------------------------------------------------------------------------------
-- SAO accounts (Supabase Auth users that are also in this table)
-- ---------------------------------------------------------------------------------------------------------------

create table admins (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  email text not null unique,
  title text,                                                   -- display label only (e.g. "SAST Focal Person"); no permissions
  must_choose_password boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references admins on delete set null
);

-- ---------------------------------------------------------------------------------------------------------------
-- Settings, logs, throttling, problem reports, imports
-- ---------------------------------------------------------------------------------------------------------------

create table settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references admins on delete set null
);

-- Append-only (see 20261205000003_rules.sql). Every SAO write lands here, PDF downloads included.
create table audit_log (
  id bigserial primary key,
  actor text not null,                                          -- admin user id, 'system', or 'student:<id>'
  action text not null,                                         -- period.open, student.reset, report.download ...
  target text,
  detail jsonb,
  ip inet,
  at timestamptz not null default now()
);
create index on audit_log (at desc);

-- Sign-in lockouts. key is e.g. 'student:<id>:<ip>', 'ip:<ip>', 'admin:<email>:<ip>', 'totp:<user>'.
create table login_attempts (
  key text primary key,
  failures int not null default 0,
  first_failed_at timestamptz not null default now(),
  locked_until timestamptz
);

create table problem_reports (
  id serial primary key,
  student_id int references students on delete set null,       -- null when sent from a sign-in page
  typed_student_id text check (char_length(typed_student_id) <= 20),
  page text not null check (char_length(page) <= 200),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  ip_key text,                                                  -- hashed IP, for the 5-per-hour limit
  created_at timestamptz not null default now(),
  solved_at timestamptz,
  solved_by uuid references admins on delete set null,
  check ((solved_at is null) = (solved_by is null))
);
create index on problem_reports (created_at desc) where solved_at is null;

create table import_batches (
  id serial primary key,
  semester_id int not null references semesters,
  kind text not null check (kind in ('students', 'instructors', 'subjects', 'classes', 'enrolments')),
  file_name text not null,
  uploaded_by uuid references admins on delete set null,
  status text not null default 'review' check (status in ('review', 'published', 'discarded')),
  report jsonb,                                                 -- row counts, errors, "same one?" answers
  created_at timestamptz not null default now(),
  published_at timestamptz
);

-- How students prove who they are at first sign-in / forgot password: "birthdate", or "last_name" when MIS
-- can't share birthdates (weaker). Changed on Settings.
insert into settings (key, value) values ('student_sign_in_method', '"birthdate"');
