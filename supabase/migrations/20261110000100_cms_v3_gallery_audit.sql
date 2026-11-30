-- =============================================================================
-- Drawtiq CMS · Migration B · 20261110000100_cms_v3_gallery_audit
--
-- ADDITIVE ONLY, safe to re-run. Run after Migration A2, in the SQL editor.
-- Deletes nothing and never overwrites content you have edited.
--
--   1. Projects: a button under the case-study description ("View on
--      Behance") — two new, empty columns. The image gallery uses the
--      existing projects.gallery column.
--   2. Team: any number of people may share a role or a team (removes any
--      leftover one-person-per-value rule; no rows change).
--   3. Header menu: "Audit" (/design-review) becomes a normal menu row, so it
--      is listed and editable in Header & Footer. Added once, after Services.
--   4. About: the team section introduces the people from the Team page
--      (only replaces the copy while it is still the original text), and the
--      studio photo section is hidden (its data is kept).
--   5. Raises the CMS marker to level 3.
--
-- Afterwards run supabase/manual/20261110000100_cms_v3_gallery_audit.verify.sql.
-- Undo: supabase/manual/20261110000100_cms_v3_gallery_audit.rollback.sql.
-- =============================================================================

begin;

-- Stop unless Migration A2 (level 2) is active.
do $$
begin
  if coalesce((
    select (content ->> 'version')::int from public.page_sections
    where page_key = 'system' and section_key = 'cms-v2'
  ), 0) < 2 then
    raise exception 'Run Migration A2 (20261108000200_cms_v2_media.sql) first.';
  end if;
end $$;

-- 1. Case-study button (both empty = no button).
alter table public.projects add column if not exists external_url text;
alter table public.projects add column if not exists external_label text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_external_url_check' and conrelid = 'public.projects'::regclass) then
    alter table public.projects add constraint projects_external_url_check
      check (external_url is null or (external_url ~* '^https?://\S+$' and char_length(external_url) <= 500));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_external_label_check' and conrelid = 'public.projects'::regclass) then
    alter table public.projects add constraint projects_external_label_check
      check (external_label is null or char_length(external_label) <= 80);
  end if;
end $$;

-- 2. Team: drop every UNIQUE rule on team_members except the primary key.
do $$
declare
  rec record;
begin
  for rec in
    select conname from pg_constraint
    where conrelid = 'public.team_members'::regclass and contype = 'u'
  loop
    execute format('alter table public.team_members drop constraint %I', rec.conname);
  end loop;
  for rec in
    select i.relname as index_name
    from pg_index x
    join pg_class i on i.oid = x.indexrelid
    where x.indrelid = 'public.team_members'::regclass and x.indisunique and not x.indisprimary
      and not exists (select 1 from pg_constraint c where c.conindid = x.indexrelid)
  loop
    execute format('drop index public.%I', rec.index_name);
  end loop;
end $$;

-- 3. "Audit" in the header menu, right after Services (once).
do $$
declare
  after_services integer;
begin
  if not exists (select 1 from public.nav_items where href = '/design-review') then
    select order_index into after_services from public.nav_items where href = '/services' order by order_index limit 1;
    if after_services is null then
      select coalesce(max(order_index), 0) into after_services from public.nav_items;
    end if;
    update public.nav_items set order_index = order_index + 1 where order_index > after_services;
    insert into public.nav_items (label, href, order_index, is_visible, is_external)
    values ('Audit', '/design-review', after_services + 1, true, false);
  end if;
end $$;

-- 4a. About team section: new copy only while the original text is unchanged.
update public.about_sections
set content = (content - 'disclaimer') || jsonb_build_object(
  'eyebrow', 'The team',
  'heading', 'The people who <em>do the work.</em>',
  'note', 'The designers you meet at the start stay with your project through launch.',
  'linkLabel', 'Meet the whole team',
  'linkHref', '/team'
)
where section_key = 'team'
  and content ->> 'eyebrow' = 'The people behind the pixels';

-- 4b. Edited team copy is kept; only the new link fields are added.
update public.about_sections
set content = content || jsonb_build_object('linkLabel', 'Meet the whole team', 'linkHref', '/team')
where section_key = 'team' and not (content ? 'linkLabel');

-- 4c. Studio photo section: hidden, data kept.
update public.about_sections set is_visible = false where section_key = 'studio-band' and is_visible;

-- 5. CMS level 3.
update public.page_sections
set content = content || jsonb_build_object('version', 3, 'migration', '20261110000100_cms_v3_gallery_audit')
where page_key = 'system' and section_key = 'cms-v2'
  and coalesce((content ->> 'version')::int, 0) < 3;

commit;
