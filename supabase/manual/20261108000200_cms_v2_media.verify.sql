-- Drawtiq CMS · Migration A2 · verification (READ-ONLY). Every row should show ok = true.
select 'marker level 2' as check, (select (content ->> 'version')::int >= 2 from public.page_sections where page_key = 'system' and section_key = 'cms-v2') as ok
union all select 'projects.lead column', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name = 'lead')
union all select 'built-in projects have a cover image', not exists (select 1 from public.projects where slug in ('northstar', 'bloomwell', 'form-object', 'orbit', 'goodkind', 'field-notes') and coalesce(cover_image_path, '') = '')
union all select 'application form text stored', (select coalesce(content -> 'form' ->> 'submitLabel', '') <> '' from public.page_sections where page_key = 'careers-role' and section_key = 'apply')
union all select 'services have a hover preview', not exists (select 1 from public.services where slug in ('ui-ux-design', 'digital-product-design', 'brand-identity', 'graphic-design', 'motion-design', 'video-editing') and coalesce(preview_path, '') = '');
