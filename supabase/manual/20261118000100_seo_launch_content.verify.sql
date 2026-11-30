-- Checks Migration C (20261118000100_seo_launch_content). Read-only.
-- Every row should say ok = true.

select 'no unfinished note on the homepage' as check,
  not exists (select 1 from public.homepage_sections where content::text like '%[ADD:%') as ok
union all
select 'Team has a search record',
  exists (select 1 from public.page_sections where page_key = 'team' and section_key = 'seo' and coalesce(seo_title, '') <> '')
union all
select 'Design review has a search record',
  exists (select 1 from public.page_sections where page_key = 'design-review' and section_key = 'seo' and coalesce(seo_title, '') <> '')
union all
select 'every published service has a search title and description',
  not exists (select 1 from public.services where status = 'published' and (coalesce(seo_title, '') = '' or coalesce(seo_description, '') = ''));
