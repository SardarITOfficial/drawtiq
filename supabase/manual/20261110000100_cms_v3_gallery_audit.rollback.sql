-- Undo Migration B (20261110000100_cms_v3_gallery_audit). Review before running.
--
-- * The site goes back to level 2: the code again adds "Audit" by itself, and
--   the case-study button fields are hidden in the admin.
-- * The Audit menu row is removed only if it is still exactly as the
--   migration created it.
-- * The new project columns are KEPT (dropping them would delete any button
--   text and links entered since). Drop them by hand only if you are sure.
-- * Gallery images stay in projects.gallery (that column existed before).

begin;

update public.page_sections
set content = content || jsonb_build_object('version', 2, 'migration', '20261108000200_cms_v2_media')
where page_key = 'system' and section_key = 'cms-v2'
  and coalesce((content ->> 'version')::int, 0) = 3;

do $$
declare
  removed_order integer;
begin
  delete from public.nav_items
  where href = '/design-review' and label = 'Audit' and is_visible and not is_external
  returning order_index into removed_order;
  if removed_order is not null then
    update public.nav_items set order_index = order_index - 1 where order_index > removed_order;
  end if;
end $$;

-- About: original team copy (only while it is still the migration's text) and the photo section.
update public.about_sections
set content = (content - 'linkLabel' - 'linkHref') || jsonb_build_object(
  'eyebrow', 'The people behind the pixels',
  'heading', 'Small team. <em>Long attention spans.</em>',
  'note', 'A flexible studio model brings the right creative skills together around each project.',
  'disclaimer', 'The team grid illustrates the studio disciplines, not named individual staff profiles.'
)
where section_key = 'team' and content ->> 'eyebrow' = 'The team'
  and content ->> 'heading' = 'The people who <em>do the work.</em>';

update public.about_sections set is_visible = true where section_key = 'studio-band';

commit;
