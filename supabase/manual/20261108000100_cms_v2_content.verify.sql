-- Drawtiq CMS · Migration A · verification (READ-ONLY)
-- Run after the migration. Every row should show ok = true.
-- Counts below were taken from the public snapshot; hidden rows only add to them.

select 'marker present' as check, exists(select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2') as ok
union all select 'faqs table has RLS', (select relrowsecurity from pg_class where oid = 'public.faqs'::regclass)
union all select 'faqs policies (2)', (select count(*) = 2 from pg_policies where schemaname = 'public' and tablename = 'faqs')
union all select 'pricing FAQs copied (>= 4)', (select count(*) >= 4 from public.faqs where page_key = 'pricing')
union all select 'pricing FAQ count matches source', (select count(*) from public.faqs where page_key = 'pricing') = (select count(*) from public.pricing_faqs)
union all select 'careers FAQ count matches source', (select count(*) from public.faqs where page_key = 'careers') = (select count(*) from public.careers_faqs)
union all select 'every service has FAQs', not exists (select 1 from public.services s where s.status = 'published' and not exists (select 1 from public.faqs f where f.service_id = s.id))
union all select 'projects columns added', (select count(*) = 3 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name in ('project_type', 'stats', 'is_concept'))
union all select 'concept projects flagged (5)', (select count(*) = 5 from public.projects where is_concept and slug in ('bloomwell', 'form-object', 'orbit', 'goodkind', 'field-notes'))
union all select 'mavryqo not a concept', not exists (select 1 from public.projects where slug like 'mavryqo%' and is_concept)
union all select 'stats start empty', not exists (select 1 from public.projects where stats <> '[]'::jsonb)
union all select 'site name is Drawtiq', (select site_name = 'Drawtiq' from public.global_settings where id = '00000000-0000-0000-0000-000000000001')
union all select 'SEO title unchanged', (select seo_title = 'Drawtiq — Design that moves brands forward' from public.global_settings where id = '00000000-0000-0000-0000-000000000001')
union all select 'missing sections created (7)', (select count(*) = 7 from public.page_sections where (page_key, section_key) in (('team','hero'),('team','teams'),('team','people'),('team','cta'),('global','footer-modern'),('careers-role','shared'),('careers-role','apply')))
union all select 'header logo in global/site', (select coalesce(content ->> 'logoPath', '') <> '' from public.page_sections where page_key = 'global' and section_key = 'site')
union all select 'footer logo in global/site', (select coalesce(content ->> 'footerLogoPath', '') <> '' from public.page_sections where page_key = 'global' and section_key = 'site')
union all select 'hero headline on visible hero', (select coalesce(content ->> 'heading', '') <> '' from public.homepage_sections where section_key = 'showcase-light')
union all select 'featured work list set', (select jsonb_array_length(content -> 'featuredProjects') > 0 from public.homepage_sections where section_key = 'work-section')
union all select 'every service has a hero title', not exists (select 1 from public.services where status = 'published' and coalesce(detail ->> 'heroTitle', '') = '')
union all select 'every service has deliverables', not exists (select 1 from public.services where status = 'published' and (deliverables is null or deliverables = '[]'::jsonb))
union all select 'every role has a description', not exists (select 1 from public.careers_roles where coalesce(description, '') = '')
union all select 'original FAQ tables untouched', (select count(*) from public.pricing_faqs) >= 4 and (select count(*) from public.careers_faqs) >= 3
union all select 'no rows deleted: services', (select count(*) >= 6 from public.services)
union all select 'no rows deleted: projects', (select count(*) >= 6 from public.projects)
union all select 'no rows deleted: homepage sections', (select count(*) >= 10 from public.homepage_sections);
