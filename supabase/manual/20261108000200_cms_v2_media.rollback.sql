-- Drawtiq CMS · Migration A2 · rollback
-- STEP 1 (instant, no data change): back to level 1. The site again shows the
-- built-in cover images, previews and hero lines for empty fields.
update public.page_sections
set content = jsonb_set(content, '{version}', '1'::jsonb, true)
where page_key = 'system' and section_key = 'cms-v2';

-- STEP 2 (only with explicit approval): remove the lead column.
-- alter table public.projects drop column if exists lead;
