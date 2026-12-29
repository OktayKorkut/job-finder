-- Profile foundation: what is known about a user, where it came from, and what they are looking for.
-- Every table is owned by one user and protected by row level security.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  onboarding_step text not null default 'cv'
    check (onboarding_step in ('cv', 'sources', 'review', 'preferences', 'countries', 'summary')),
  onboarding_completed_at timestamptz,
  submission_mode text not null default 'batch_approval'
    check (submission_mode in ('batch_approval', 'automatic')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_sources (
  id uuid primary key,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  kind text not null check (kind in ('cv', 'github')),
  label text not null check (char_length(label) between 1 and 200),
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  coverage text check (coverage in ('full', 'contact_only')),
  error text,
  storage_path text,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check ((kind = 'cv') = (storage_path is not null))
);
create index profile_sources_user_idx on public.profile_sources (user_id);
create unique index profile_sources_one_github_account
  on public.profile_sources (user_id, lower(label)) where kind = 'github';

create table public.profile_facts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  kind text not null check (kind in (
    'full_name', 'email', 'phone', 'location', 'linkedin', 'github', 'website',
    'experience', 'education', 'skill', 'language', 'project')),
  -- Facts sharing a key describe the same thing; the user picks one of them.
  group_key text not null,
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  status text not null default 'suggested' check (status in ('suggested', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index profile_facts_user_idx on public.profile_facts (user_id, kind);
create unique index profile_facts_one_confirmed
  on public.profile_facts (user_id, kind, group_key) where status = 'confirmed';

-- The composite keys stop a link between one user's fact and another user's source.
create table public.fact_sources (
  fact_id uuid not null,
  source_id uuid not null,
  user_id uuid not null,
  primary key (fact_id, source_id),
  foreign key (fact_id, user_id) references public.profile_facts (id, user_id) on delete cascade,
  foreign key (source_id, user_id) references public.profile_sources (id, user_id) on delete cascade
);
create index fact_sources_source_idx on public.fact_sources (source_id, user_id);
create index fact_sources_user_idx on public.fact_sources (user_id);

create table public.job_preferences (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  roles text[] not null check (cardinality(roles) > 0),
  seniorities text[] not null
    check (cardinality(seniorities) > 0 and seniorities <@ array['intern', 'junior', 'mid', 'senior', 'lead']),
  work_modes text[] not null
    check (cardinality(work_modes) > 0 and work_modes <@ array['remote', 'hybrid', 'onsite']),
  employment_types text[] not null
    check (cardinality(employment_types) > 0
      and employment_types <@ array['full_time', 'part_time', 'contract', 'internship']),
  open_to_relocation boolean not null default false,
  availability text not null default '' check (availability in ('', 'immediately', 'notice', 'date')),
  notice_weeks smallint check (notice_weeks between 1 and 52),
  available_from date,
  updated_at timestamptz not null default now(),
  check ((availability = 'notice') = (notice_weeks is not null)),
  check ((availability = 'date') = (available_from is not null))
);

create table public.target_countries (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  code text not null check (code ~ '^[A-Z]{2}$'),
  position smallint not null default 0,
  cities text[] not null default '{}',
  -- Null until the country step is answered.
  work_authorization text check (work_authorization in ('citizen', 'permit', 'sponsorship')),
  permit_type text not null default '',
  salary_min bigint check (salary_min > 0),
  salary_currency text not null default '' check (salary_currency ~ '^([A-Z]{3})?$'),
  salary_period text not null default 'year' check (salary_period in ('month', 'year')),
  salary_basis text not null default 'gross' check (salary_basis in ('net', 'gross')),
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object'),
  primary key (user_id, code),
  check (salary_min is null or salary_currency <> '')
);

-- Row level security -------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.profile_sources enable row level security;
alter table public.profile_facts enable row level security;
alter table public.fact_sources enable row level security;
alter table public.job_preferences enable row level security;
alter table public.target_countries enable row level security;

create policy "own profile: read" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own profile: update" on public.profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own sources" on public.profile_sources
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own facts" on public.profile_facts
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own fact sources" on public.fact_sources
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own preferences" on public.job_preferences
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own countries" on public.target_countries
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.profiles, public.profile_sources, public.profile_facts, public.fact_sources,
  public.job_preferences, public.target_countries from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (onboarding_step, onboarding_completed_at, submission_mode) on public.profiles to authenticated;
grant select, insert, update, delete on public.profile_sources, public.profile_facts, public.fact_sources,
  public.job_preferences, public.target_countries to authenticated;

-- Triggers -----------------------------------------------------------------

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger touch before update on public.profile_facts
  for each row execute function public.touch_updated_at();
create trigger touch before update on public.job_preferences
  for each row execute function public.touch_updated_at();

create function public.create_profile_for_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end;
$$;
create trigger create_profile after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- Operations that must happen completely or not at all ---------------------
-- They run as the caller, so row level security still applies.

create function public.apply_extraction(
  p_source_id uuid, p_coverage text, p_inserts jsonb, p_updates jsonb, p_links uuid[]
) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  with items as (
    select gen_random_uuid() as id, i.kind, i.group_key, i.value
    from jsonb_to_recordset(p_inserts) as i (kind text, group_key text, value jsonb)
  ), added as (
    insert into public.profile_facts (id, user_id, kind, group_key, value)
    select id, (select auth.uid()), kind, group_key, value from items
    returning id
  )
  insert into public.fact_sources (fact_id, source_id, user_id)
  select id, p_source_id, (select auth.uid()) from added;

  -- A fact the user decided on in the meantime stays as they left it.
  update public.profile_facts f set value = u.value
  from jsonb_to_recordset(p_updates) as u (id uuid, value jsonb)
  where f.id = u.id and f.status = 'suggested';

  insert into public.fact_sources (fact_id, source_id, user_id)
  select l.id, p_source_id, (select auth.uid()) from unnest(p_links) as l (id)
  on conflict do nothing;

  update public.profile_sources set status = 'ready', coverage = p_coverage, error = null
  where id = p_source_id;
  if not found then
    raise exception 'source not found' using errcode = 'P0002';
  end if;
end;
$$;

create function public.decide_facts(p_confirm uuid[], p_reject uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  -- Reject first: a group holds one confirmed fact at a time.
  update public.profile_facts set status = 'rejected' where id = any (p_reject) and status <> 'rejected';
  update public.profile_facts set status = 'confirmed' where id = any (p_confirm) and status <> 'confirmed';
end;
$$;

create function public.save_user_fact(p_id uuid, p_kind text, p_group_key text, p_value jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  update public.profile_facts set status = 'rejected'
  where kind = p_kind and group_key = p_group_key and status <> 'rejected' and id is distinct from p_id;

  if p_id is null then
    insert into public.profile_facts (user_id, kind, group_key, value, status)
    values ((select auth.uid()), p_kind, p_group_key, p_value, 'confirmed')
    returning id into v_id;
  else
    update public.profile_facts set group_key = p_group_key, value = p_value, status = 'confirmed'
    where id = p_id and kind = p_kind
    returning id into v_id;
    if v_id is null then
      raise exception 'fact not found' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end;
$$;

-- Removes a source and the suggestions only it supported. Confirmed facts are now the user's own.
create function public.delete_source(p_source_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.profile_facts f
  where f.status <> 'confirmed'
    and exists (select 1 from public.fact_sources s where s.fact_id = f.id and s.source_id = p_source_id)
    and not exists (select 1 from public.fact_sources s where s.fact_id = f.id and s.source_id <> p_source_id);
  delete from public.profile_sources where id = p_source_id;
end;
$$;

-- Saves preferences; answers already given for a country that stays selected are kept.
create function public.save_job_preferences(p_preferences jsonb, p_countries jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  insert into public.job_preferences (user_id, roles, seniorities, work_modes, employment_types,
    open_to_relocation, availability, notice_weeks, available_from)
  select v_user, p.roles, p.seniorities, p.work_modes, p.employment_types,
    p.open_to_relocation, p.availability, p.notice_weeks, p.available_from
  from jsonb_to_record(p_preferences) as p (roles text[], seniorities text[], work_modes text[],
    employment_types text[], open_to_relocation boolean, availability text, notice_weeks smallint,
    available_from date)
  on conflict (user_id) do update set
    roles = excluded.roles, seniorities = excluded.seniorities, work_modes = excluded.work_modes,
    employment_types = excluded.employment_types, open_to_relocation = excluded.open_to_relocation,
    availability = excluded.availability, notice_weeks = excluded.notice_weeks,
    available_from = excluded.available_from;

  delete from public.target_countries
  where user_id = v_user
    and code not in (select c.code from jsonb_to_recordset(p_countries) as c (code text));
  insert into public.target_countries (user_id, code, position, cities)
  select v_user, c.code, c.position, c.cities
  from jsonb_to_recordset(p_countries) as c (code text, position smallint, cities text[])
  on conflict (user_id, code) do update set position = excluded.position, cities = excluded.cities;
end;
$$;

-- The one definer function users can call: it can only ever delete the caller.
create function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.apply_extraction(uuid, text, jsonb, jsonb, uuid[]),
  public.decide_facts(uuid[], uuid[]),
  public.save_user_fact(uuid, text, text, jsonb),
  public.delete_source(uuid),
  public.save_job_preferences(jsonb, jsonb),
  public.delete_own_account()
to authenticated;

-- CV files: private bucket, each user only inside the folder named after their id ----

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cvs', 'cvs', false, 4194304, array[
  'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

create policy "own cv files: read" on storage.objects for select to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own cv files: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own cv files: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);
