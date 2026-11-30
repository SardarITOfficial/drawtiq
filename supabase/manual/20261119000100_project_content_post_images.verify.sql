-- Checks Migration D (20261119000100_project_content_post_images). Read-only.
-- Every row should say ok = true.

select 'projects.content exists' as check, exists (
  select 1 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name = 'content') as ok
union all
select 'blog_posts.cover_image_path exists', exists (
  select 1 from information_schema.columns where table_schema = 'public' and table_name = 'blog_posts' and column_name = 'cover_image_path')
union all
select 'marker is level 4', coalesce((select (content ->> 'version')::int from public.page_sections where page_key = 'system' and section_key = 'cms-v2'), 0) >= 4;
