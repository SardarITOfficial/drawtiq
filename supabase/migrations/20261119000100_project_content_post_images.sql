-- =============================================================================
-- Drawtiq CMS · Migration D · 20261119000100_project_content_post_images
--
-- ADDITIVE ONLY, safe to re-run. Adds two empty columns and changes no content.
--   1. projects.content: formatted case-study content (rich text editor).
--   2. blog_posts.cover_image_path: an uploaded thumbnail for the blog cards.
--   3. Raises the CMS marker to level 4 so the admin shows the new fields.
--
-- Afterwards run supabase/manual/20261119000100_project_content_post_images.verify.sql.
-- =============================================================================

begin;

alter table public.projects add column if not exists content jsonb;
alter table public.blog_posts add column if not exists cover_image_path text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_content_object' and conrelid = 'public.projects'::regclass) then
    alter table public.projects add constraint projects_content_object
      check (content is null or (jsonb_typeof(content) = 'object' and pg_column_size(content) < 300000));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'blog_posts_cover_image_length' and conrelid = 'public.blog_posts'::regclass) then
    alter table public.blog_posts add constraint blog_posts_cover_image_length
      check (cover_image_path is null or char_length(cover_image_path) <= 500);
  end if;
end $$;

update public.page_sections
set content = content || jsonb_build_object('version', 4, 'migration', '20261119000100_project_content_post_images')
where page_key = 'system' and section_key = 'cms-v2'
  and coalesce((content ->> 'version')::int, 0) < 4;

commit;
