-- Careers job pages, job applications, and the Team page footer link.
--
-- Additive and safe to re-run. Existing roles keep their content; each gets a
-- slug from its title. Requires 20261029000100_team_access.sql (role helpers)
-- and 20261023000200_inquiry_rate_limits.sql (rate limiter).

-- ---------------------------------------------------------------------------
-- Job detail fields on careers_roles
-- ---------------------------------------------------------------------------

alter table public.careers_roles
  add column if not exists slug text,
  add column if not exists location text,
  add column if not exists employment_type text,
  add column if not exists description text,
  add column if not exists responsibilities text,
  add column if not exists requirements text,
  add column if not exists nice_to_have text,
  add column if not exists is_open boolean not null default true;

-- Slug from the title for rows that have none ("Senior Product Designer" ->
-- "senior-product-designer"). Duplicates get a numeric suffix.
do $$
declare
  rec record;
  base text;
  candidate text;
  n integer;
begin
  for rec in select id, title from public.careers_roles where slug is null or btrim(slug) = '' order by order_index, created_at loop
    base := trim(both '-' from regexp_replace(lower(rec.title), '[^a-z0-9]+', '-', 'g'));
    if base = '' then base := 'role'; end if;
    candidate := base;
    n := 1;
    while exists (select 1 from public.careers_roles where slug = candidate and id <> rec.id) loop
      n := n + 1;
      candidate := base || '-' || n;
    end loop;
    update public.careers_roles set slug = candidate where id = rec.id;
  end loop;
end $$;

create unique index if not exists careers_roles_slug_key on public.careers_roles (slug) where slug is not null;

do $$
begin
  alter table public.careers_roles
    add constraint careers_roles_slug_format check (slug is null or slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');
exception
  when duplicate_object then null;
end $$;

comment on column public.careers_roles.responsibilities is 'One item per line.';
comment on column public.careers_roles.requirements is 'One item per line.';
comment on column public.careers_roles.nice_to_have is 'One item per line.';
comment on column public.careers_roles.is_open is 'When false, the job page shows that applications are closed.';

-- ---------------------------------------------------------------------------
-- Job applications
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.application_status as enum ('new', 'reviewing', 'shortlisted', 'rejected', 'hired', 'archived');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  role_id uuid references public.careers_roles (id) on delete set null,
  role_slug text not null,
  role_title text not null,
  name text not null,
  email text not null,
  phone text,
  location text,
  portfolio_url text,
  linkedin_url text,
  resume_url text,
  cover_letter text not null,
  status public.application_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_applications_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint job_applications_email_format check (
    char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  constraint job_applications_phone_length check (phone is null or char_length(phone) <= 40),
  constraint job_applications_location_length check (location is null or char_length(location) <= 120),
  constraint job_applications_urls check (
    (portfolio_url is null or (char_length(portfolio_url) <= 500 and portfolio_url ~* '^https?://'))
    and (linkedin_url is null or (char_length(linkedin_url) <= 500 and linkedin_url ~* '^https?://'))
    and (resume_url is null or (char_length(resume_url) <= 500 and resume_url ~* '^https?://'))
  ),
  constraint job_applications_letter_length check (char_length(btrim(cover_letter)) between 20 and 6000)
);

create index if not exists job_applications_status_created_idx
  on public.job_applications (status, created_at desc);

drop trigger if exists job_applications_set_updated_at on public.job_applications;
create trigger job_applications_set_updated_at
  before update on public.job_applications
  for each row execute function public.set_updated_at();

alter table public.job_applications enable row level security;

-- Every active team member can read applications; owner/admin manage them.
drop policy if exists "Admins can read job applications" on public.job_applications;
create policy "Admins can read job applications"
  on public.job_applications for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update job applications" on public.job_applications;
create policy "Admins can update job applications"
  on public.job_applications for update to authenticated
  using (public.can_manage_inquiries())
  with check (public.can_manage_inquiries());

drop policy if exists "Admins can delete job applications" on public.job_applications;
create policy "Admins can delete job applications"
  on public.job_applications for delete to authenticated
  using (public.can_manage_inquiries());

revoke all on public.job_applications from anon, authenticated;
grant select, update, delete on public.job_applications to authenticated;

-- The only public write path: validates the role and rate-limits by email
-- and IP hash (same limiter as inquiries).
create or replace function public.submit_job_application(
  p_role_slug text,
  p_name text,
  p_email text,
  p_phone text,
  p_location text,
  p_portfolio_url text,
  p_linkedin_url text,
  p_resume_url text,
  p_cover_letter text,
  p_ip_hash text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.careers_roles;
  v_id uuid;
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  select * into v_role
  from public.careers_roles
  where slug = btrim(p_role_slug) and is_visible = true
  limit 1;

  if not found then
    raise exception 'role_not_found' using errcode = 'DT404';
  end if;

  if not v_role.is_open then
    raise exception 'role_closed' using errcode = 'DT409';
  end if;

  if not public.consume_inquiry_rate_limit('apply-email:' || md5(v_email), 3, 3600) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if p_ip_hash is not null and p_ip_hash ~ '^[a-f0-9]{64}$' then
    if not public.consume_inquiry_rate_limit('apply-ip:' || p_ip_hash, 10, 3600) then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
  end if;

  insert into public.job_applications (
    role_id, role_slug, role_title, name, email, phone, location,
    portfolio_url, linkedin_url, resume_url, cover_letter
  )
  values (
    v_role.id, v_role.slug, v_role.title, btrim(p_name), v_email,
    nullif(btrim(coalesce(p_phone, '')), ''),
    nullif(btrim(coalesce(p_location, '')), ''),
    nullif(btrim(coalesce(p_portfolio_url, '')), ''),
    nullif(btrim(coalesce(p_linkedin_url, '')), ''),
    nullif(btrim(coalesce(p_resume_url, '')), ''),
    btrim(p_cover_letter)
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_job_application(text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_job_application(text, text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Footer: link to the new Team page, after About (only if not already there).
-- ---------------------------------------------------------------------------

do $$
declare
  v_about integer;
begin
  if not exists (select 1 from public.footer_links where href = '/team') then
    select order_index into v_about from public.footer_links where href = '/about' limit 1;
    if v_about is null then
      insert into public.footer_links (label, href, order_index) values ('Team', '/team', 99);
    else
      update public.footer_links set order_index = order_index + 1 where order_index > v_about;
      insert into public.footer_links (label, href, order_index) values ('Team', '/team', v_about + 1);
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Team members: real people profiles for the Team page. Rows without a name
-- keep showing as discipline cards, as before.
-- ---------------------------------------------------------------------------

alter table public.team_members
  add column if not exists name text,
  add column if not exists photo_path text,
  add column if not exists bio text,
  add column if not exists linkedin_url text,
  add column if not exists website_url text;

do $$
begin
  alter table public.team_members
    add constraint team_members_profile_check check (
      (name is null or char_length(btrim(name)) between 1 and 120)
      and (bio is null or char_length(bio) <= 1200)
      and (photo_path is null or char_length(photo_path) <= 500)
      and (linkedin_url is null or (char_length(linkedin_url) <= 500 and linkedin_url ~* '^https?://'))
      and (website_url is null or (char_length(website_url) <= 500 and website_url ~* '^https?://'))
    );
exception
  when duplicate_object then null;
end $$;

comment on column public.team_members.name is 'Person''s name. When empty, the row shows as a discipline card.';
