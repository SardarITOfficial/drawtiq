-- Checks Migration B (20261110000100_cms_v3_gallery_audit). Read-only.
-- Every row should say ok = true.

select 'marker is level 3' as check, coalesce((content ->> 'version')::int, 0) >= 3 as ok
from public.page_sections where page_key = 'system' and section_key = 'cms-v2'
union all
select 'projects.external_url exists', exists (
  select 1 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name = 'external_url')
union all
select 'projects.external_label exists', exists (
  select 1 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name = 'external_label')
union all
select 'no unique rule on team_members besides the key', not exists (
  select 1 from pg_index x where x.indrelid = 'public.team_members'::regclass and x.indisunique and not x.indisprimary)
union all
select 'exactly one Audit menu row', (select count(*) from public.nav_items where href = '/design-review') = 1
union all
select 'Audit comes right after Services',
  coalesce((select order_index from public.nav_items where href = '/design-review' limit 1)
         = (select order_index from public.nav_items where href = '/services' limit 1) + 1, true)
union all
select 'about team section has a link', exists (
  select 1 from public.about_sections where section_key = 'team' and content ? 'linkLabel')
union all
select 'studio photo section hidden', not exists (
  select 1 from public.about_sections where section_key = 'studio-band' and is_visible);

-- The header menu, in order:
select order_index, label, href, is_visible from public.nav_items order by order_index;
