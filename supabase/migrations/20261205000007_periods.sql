-- Phase 5: the SAO creates and edits evaluation periods and picks the current semester.
-- Opening, closing and cancelling are in 20261205000003_rules.sql. Each function here is one transaction.

create function admin_check(p_actor uuid) returns void language plpgsql as $$
begin
  if not exists (select 1 from admins where user_id = p_actor) then
    raise exception 'only an SAO admin can do this';
  end if;
end $$;

-- The semester's id, created if it doesn't exist yet.
create function ensure_semester(p_year text, p_term term) returns int language plpgsql as $$
declare
  v_id int;
begin
  if p_year !~ '^[0-9]{4}-[0-9]{4}$' or split_part(p_year, '-', 2)::int <> split_part(p_year, '-', 1)::int + 1 then
    raise exception 'school year must be two years in a row, like 2026-2027';
  end if;
  insert into semesters (academic_year, term) values (p_year, p_term)
    on conflict (academic_year, term) do nothing;
  select id into v_id from semesters where academic_year = p_year and term = p_term;
  return v_id;
end $$;

-- A draft period for a semester (created if new), covering the chosen colleges.
create function create_period(p_year text, p_term term, p_colleges smallint[], p_opens timestamptz,
                              p_closes timestamptz, p_actor uuid) returns int language plpgsql as $$
declare
  v_semester int;
  v_period int;
begin
  perform admin_check(p_actor);
  if coalesce(cardinality(p_colleges), 0) = 0 then raise exception 'choose at least one college'; end if;
  if p_closes is not null and p_closes <= now() then raise exception 'the closing date has already passed'; end if;
  v_semester := ensure_semester(p_year, p_term);
  if exists (select 1 from evaluation_periods where semester_id = v_semester and status <> 'cancelled') then
    raise exception 'this semester already has an evaluation period';
  end if;
  insert into evaluation_periods (semester_id, opens_at, closes_at, created_by)
    values (v_semester, p_opens, p_closes, p_actor)
    returning id into v_period;
  insert into period_colleges (period_id, college_id) select v_period, unnest(p_colleges);
  perform audit(p_actor::text, 'period.create', v_period::text,
                jsonb_build_object('semester', v_semester, 'colleges', p_colleges, 'opens_at', p_opens,
                                   'closes_at', p_closes));
  return v_period;
end $$;

-- Change a period's dates, and its colleges while it is still a draft. An open period can only move its dates.
create function update_period(p_period int, p_colleges smallint[], p_opens timestamptz, p_closes timestamptz,
                              p_actor uuid) returns void language plpgsql as $$
declare
  p evaluation_periods;
begin
  perform admin_check(p_actor);
  select * into p from evaluation_periods where id = p_period for update;
  if not found then raise exception 'period % not found', p_period; end if;
  if p.status not in ('draft', 'open') then raise exception 'a % period can no longer be changed', p.status; end if;
  if p_closes is not null and p_closes <= now() then raise exception 'the closing date has already passed'; end if;

  if p.status = 'draft' then
    if coalesce(cardinality(p_colleges), 0) = 0 then raise exception 'choose at least one college'; end if;
    delete from period_colleges where period_id = p_period and college_id <> all (p_colleges);
    insert into period_colleges (period_id, college_id) select p_period, unnest(p_colleges)
      on conflict do nothing;
    update evaluation_periods set opens_at = p_opens, closes_at = p_closes where id = p_period;
  else
    -- Open: the start already happened; only the closing date moves.
    update evaluation_periods set closes_at = p_closes where id = p_period;
  end if;
  perform audit(p_actor::text, 'period.update', p_period::text,
                jsonb_build_object('colleges', p_colleges, 'opens_at', p_opens, 'closes_at', p_closes));
end $$;

-- One current semester at a time: Records and the student side default to it.
create function set_current_semester(p_semester int, p_actor uuid) returns void language plpgsql as $$
begin
  perform admin_check(p_actor);
  if not exists (select 1 from semesters where id = p_semester) then
    raise exception 'semester % not found', p_semester;
  end if;
  update semesters set is_current = false where is_current and id <> p_semester;
  update semesters set is_current = true where id = p_semester;
  perform audit(p_actor::text, 'semester.set_current', p_semester::text);
end $$;

-- How many classes a period covers: frozen ones once open, otherwise what opening would freeze now.
create function period_class_count(p_period int) returns int language sql stable as $$
  select case
    when (select status from evaluation_periods where id = p_period) = 'draft'
      then (select count(*)::int from period_candidate_classes(p_period))
    else (select count(*)::int from period_classes where period_id = p_period)
  end;
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
