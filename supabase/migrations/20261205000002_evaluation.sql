-- The questionnaire, evaluation periods, and the forms students fill in.

create type period_status as enum ('draft', 'open', 'closed', 'cancelled');
create type response_status as enum ('in_progress', 'submitted');

-- ---------------------------------------------------------------------------------------------------------------
-- Questionnaire: 30 items, 3 parts of 10 (docs/SPEC.md). Wording mirrors src/modules/sast/instrument.ts.
-- ---------------------------------------------------------------------------------------------------------------

create table questionnaire_items (
  item_no smallint primary key check (item_no between 1 and 30),
  part smallint not null check (part between 1 and 3),
  part_title text not null,
  text text not null,
  check (part = (item_no - 1) / 10 + 1)
);

insert into questionnaire_items (item_no, part, part_title, text) values
  (1,  1, 'Management',  'Comes to class on time.'),
  (2,  1, 'Management',  'Attends class regularly.'),
  (3,  1, 'Management',  'Orients about the University VMGO, the course and its objectives, requirements, grading system and classroom policies.'),
  (4,  1, 'Management',  'Asks questions, gives challenging examinations, and requires course outputs that develop analytical/critical thinking skills.'),
  (5,  1, 'Management',  'Gives and clarifies relevant assignments.'),
  (6,  1, 'Management',  'Maximizes class hour for learning.'),
  (7,  1, 'Management',  'Checks and returns test papers/course requirements promptly.'),
  (8,  1, 'Management',  'Gives time for consultation with students to assist their concerns.'),
  (9,  1, 'Management',  'Treats students fairly.'),
  (10, 1, 'Management',  'Exhibits ability to regulate acceptable behavior in the classroom.'),
  (11, 2, 'Performance', 'Comes to class prepared.'),
  (12, 2, 'Performance', 'Shows mastery of the lesson.'),
  (13, 2, 'Performance', 'Presents lesson clearly, systematically, and substantially.'),
  (14, 2, 'Performance', 'Creates more learning opportunities for students'' active participation by providing interactive/collaborative activities.'),
  (15, 2, 'Performance', 'Facilitates learning with the application of appropriate technological tools to carry out the intended learning outcomes.'),
  (16, 2, 'Performance', 'Speaks the language of instruction (English or Filipino) clearly and fluently.'),
  (17, 2, 'Performance', 'Delivers thought-provoking questions.'),
  (18, 2, 'Performance', 'Knows when the students have difficulty understanding the lesson and finds ways to make it easy.'),
  (19, 2, 'Performance', 'Integrates values into the lesson.'),
  (20, 2, 'Performance', 'Inspires students'' self-reliance in their quest for knowledge.'),
  (21, 3, 'Personality', 'Wears appropriate/smart-casual attire whether in face-to-face or online class arrangements.'),
  (22, 3, 'Personality', 'Exhibits pleasant disposition.'),
  (23, 3, 'Personality', 'Elicits positive reactions from students.'),
  (24, 3, 'Personality', 'Establishes harmonious relationship with students.'),
  (25, 3, 'Personality', 'Is professional in dealing with students.'),
  (26, 3, 'Personality', 'Uses appropriate language.'),
  (27, 3, 'Personality', 'Exhibits leniency in making decisions to accommodate students'' issues and concerns.'),
  (28, 3, 'Personality', 'Shows the ability to facilitate students'' academic needs and progress.'),
  (29, 3, 'Personality', 'Treats every student with equal respect.'),
  (30, 3, 'Personality', 'Entertains feedback and accepts constructive criticism from students.');

-- ---------------------------------------------------------------------------------------------------------------
-- Evaluation periods: one per semester, colleges chosen on the period (docs/DECISIONS.md #2).
-- ---------------------------------------------------------------------------------------------------------------

create table evaluation_periods (
  id serial primary key,
  semester_id int not null references semesters,
  status period_status not null default 'draft',
  opens_at timestamptz,                                         -- null = opens when the SAO presses Open
  closes_at timestamptz,                                        -- null = closes when the SAO presses Close
  opened_at timestamptz,
  closed_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid references admins on delete set null,
  created_at timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
-- One period per semester (a cancelled one doesn't count), and only one open at a time.
create unique index evaluation_periods_one_per_semester on evaluation_periods (semester_id) where status <> 'cancelled';
create unique index evaluation_periods_one_open on evaluation_periods ((true)) where status = 'open';

create table period_colleges (
  period_id int not null references evaluation_periods on delete cascade,
  college_id smallint not null references colleges,
  primary key (period_id, college_id)
);

-- Classes frozen into the period when it opens; snapshot frozen when it closes.
create table period_classes (
  period_id int not null references evaluation_periods,
  class_id int not null references classes,
  snapshot jsonb,                                               -- instructor, rank, college, course code, section at close
  primary key (period_id, class_id),
  unique (class_id)                                             -- a class is rated in one period only (one per semester)
);

-- ---------------------------------------------------------------------------------------------------------------
-- Forms
-- ---------------------------------------------------------------------------------------------------------------

-- One form = one student rating one class in one period. enrolment_id goes null if the student is deleted,
-- so results survive; class_id stays so reports never depend on the student link.
create table responses (
  id uuid primary key default gen_random_uuid(),
  period_id int not null,
  class_id int not null,
  enrolment_id int references enrolments on delete set null,
  status response_status not null default 'in_progress',
  total_score smallint,                                         -- computed by the database on submit; never shown to students
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  voided_at timestamptz,
  voided_by uuid references admins on delete set null,
  void_reason text check (char_length(void_reason) <= 500),
  foreign key (period_id, class_id) references period_classes (period_id, class_id),
  check (status = 'submitted' or (total_score is null and submitted_at is null)),
  check (voided_at is null or status = 'submitted')
);
-- One live response per student per class per period. A voided one frees the place so the student can rate again.
create unique index responses_one_per_enrolment on responses (period_id, enrolment_id) where voided_at is null;
create index on responses (class_id) where status = 'submitted' and voided_at is null;

create table answers (
  response_id uuid not null references responses on delete cascade,
  item_no smallint not null references questionnaire_items,
  score smallint not null check (score between 1 and 5),
  primary key (response_id, item_no)
);

-- IV. Comments/Suggestions. Kept apart from answers; shown to the SAO unnamed and in random order.
create table comments (
  response_id uuid primary key references responses on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000)
);

-- "Not my class": a student hides a wrongly loaded class while the period is open and they haven't submitted it.
create table not_my_class (
  enrolment_id int not null references enrolments on delete cascade,
  period_id int not null references evaluation_periods on delete cascade,
  marked_at timestamptz not null default now(),
  primary key (enrolment_id, period_id)
);
