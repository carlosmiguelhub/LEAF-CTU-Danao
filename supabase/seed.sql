-- Local/staging seed. Runs after migrations on `supabase db reset`. No real people.

insert into colleges (code, name) values
  ('COT', 'College of Technology'),
  ('CME', 'College of Management and Entrepreneurship'),
  ('COE', 'College of Engineering'),
  ('CEAS', 'College of Education, Arts and Sciences');

insert into programs (college_id, code, name) values
  ((select id from colleges where code = 'COT'), 'BSIT', 'Bachelor of Science in Information Technology'),
  ((select id from colleges where code = 'COT'), 'BIT-ELX', 'Bachelor of Industrial Technology major in Electronics'),
  ((select id from colleges where code = 'CME'), 'BSHM', 'Bachelor of Science in Hospitality Management'),
  ((select id from colleges where code = 'COE'), 'BSCE', 'Bachelor of Science in Civil Engineering'),
  ((select id from colleges where code = 'CEAS'), 'BEED', 'Bachelor of Elementary Education');

insert into semesters (academic_year, term, is_current) values ('2026-2027', '1st', true);
