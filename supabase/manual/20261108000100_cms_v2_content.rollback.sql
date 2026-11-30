-- Drawtiq CMS · Migration A · rollback
--
-- STEP 1 (instant, no data change): switch the website back to the previous
-- rendering. Everything Migration A added stays in place and is ignored.
update public.page_sections set is_visible = false
where page_key = 'system' and section_key = 'cms-v2';

-- To switch CMS v2 on again later:
--   update public.page_sections set is_visible = true where page_key = 'system' and section_key = 'cms-v2';

-- -----------------------------------------------------------------------------
-- STEP 2 (only with explicit approval; removes what Migration A added).
-- Kept commented out on purpose. Take a Supabase backup first. Values that
-- Migration A filled into empty fields are harmless for the previous
-- rendering and are left in place; restore single values from the snapshot
-- (.cms-phase0/data/*.json, matched by id) if ever needed.
-- -----------------------------------------------------------------------------
-- begin;
-- delete from public.page_sections where page_key = 'system' and section_key = 'cms-v2';
-- drop table if exists public.faqs;                           -- FAQ copies; originals were never changed
-- alter table public.projects drop column if exists project_type;
-- alter table public.projects drop column if exists stats;
-- alter table public.projects drop column if exists is_concept;
-- update public.global_settings set site_name = 'Drawtiq — Design that moves brands forward' where id = '00000000-0000-0000-0000-000000000001';
-- update public.homepage_sections set is_visible = true where section_key in ('hero', 'trust-strip', 'contact-section');
-- delete from public.page_sections where (page_key, section_key) in (('team','hero'),('team','teams'),('team','people'),('team','cta'),('global','footer-modern'),('careers-role','shared'),('careers-role','apply'));
-- -- Re-adding the unique role rule fails if two people now share a role:
-- -- alter table public.team_members add constraint team_members_role_key unique (role);
-- commit;
