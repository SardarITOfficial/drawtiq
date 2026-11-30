-- =============================================================================
-- Drawtiq CMS · Phase 5 · cleanup  —  DO NOT RUN WITHOUT SEPARATE APPROVAL
-- =============================================================================
--
-- This script PERMANENTLY deletes the leftover records and retired columns that
-- the restructured CMS no longer reads. It is kept in supabase/manual/ (not in
-- migrations/) so the Supabase CLI can never apply it automatically.
--
-- SAFETY:
-- * The script ends with ROLLBACK, so running it as-is changes nothing. After
--   explicit approval, replace the final ROLLBACK with COMMIT.
-- * Run it only after the new code has been live and checked, Migration A and
--   A2 are applied, and a fresh Supabase backup exists.
-- * After this runs, rolling the CODE back to before the CMS restructuring is
--   no longer possible (the old code reads some of these columns).
--
-- What it removes (all verified unused by the restructured site):
--   1. Five duplicate global_settings rows (the site reads only …0001).
--   2. Archived homepage records never shown: hero, trust-strip, contact-section.
--   3. The unused footer "mailto" social row (the footer shows General's email).
--   4. Stored JSON keys the site no longer reads.
--   5. The old FAQ tables (their rows were copied to faqs with the same IDs).
--   6. Retired columns.
-- Then it adds single-row guards so duplicate settings can never come back.
-- =============================================================================

begin;

-- Guard: stop if the CMS v2 switch or the canonical settings row is missing.
do $$
begin
  if not exists (select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2' and is_visible) then
    raise exception 'CMS v2 is not active: run Migration A first.';
  end if;
  if not exists (select 1 from public.global_settings where id = '00000000-0000-0000-0000-000000000001') then
    raise exception 'Canonical global_settings row is missing.';
  end if;
  if (select count(*) from public.faqs where page_key = 'pricing') < (select count(*) from public.pricing_faqs)
     or (select count(*) from public.faqs where page_key = 'careers') < (select count(*) from public.careers_faqs) then
    raise exception 'Not every Pricing/Careers FAQ was copied to faqs.';
  end if;
end $$;

-- 1. Duplicate settings rows (identical content to …0001; never shown).
delete from public.global_settings
where id in (
  '21b76a49-281d-47c1-8fd6-9c731985601d',
  '8704b1df-725b-4f51-89a3-b9f188a2de87',
  '92d481d6-c78b-4d5a-a89d-33dbf6997b89',
  'afcf4ef3-e0f9-48fe-9ca1-f5abf73faea2',
  'b7753f7d-dd38-4097-b054-5aa3cb993202'
);
create unique index if not exists global_settings_single_row on public.global_settings ((true));
create unique index if not exists contact_settings_single_row on public.contact_settings ((true));

-- 2. Archived homepage records (hidden since Migration A; headline moved to the hero).
delete from public.homepage_sections where section_key in ('hero', 'trust-strip', 'contact-section');

-- 3. Unused footer email row (the footer already shows the General contact email).
delete from public.footer_social where id = '541a0fc0-ef41-40ac-a102-d8b5b0f247b8' and href like 'mailto:%';

-- 4. Stored JSON keys the site does not read.
update public.homepage_sections set content = content - 'visualAsset' - 'visualPoster' - 'visualFallback' where section_key = 'studio-section';
update public.homepage_sections set content = content - 'items' - 'note' where section_key = 'testimonials';
update public.homepage_sections set content = content - 'bottomCta' where section_key = 'work-section';
update public.about_sections set content = content - 'caption' - 'captionEyebrow' - 'imageSet' where section_key = 'studio-band';
update public.page_sections set content = content - 'stats' - 'projectType' where page_key = 'case-studies' and section_key = 'shared';
update public.page_sections set content = content - 'primaryEmail' where page_key = 'careers' and section_key = 'hero';
update public.page_sections set content = content - 'email' where page_key = 'careers' and section_key in ('role-open', 'cta');
update public.page_sections set content = content - 'logoPath' - 'footerLogoPath' where false; -- logos now live here: kept on purpose

-- 5. Old FAQ tables (copied to public.faqs with the same IDs by Migration A).
drop table if exists public.pricing_faqs;
drop table if exists public.careers_faqs;

-- 6. Retired columns.
alter table public.global_settings drop column if exists site_tagline;
alter table public.global_settings drop column if exists social_links;
alter table public.global_settings drop column if exists logo_path;
alter table public.global_settings drop column if exists footer_logo_path;
alter table public.homepage_sections drop column if exists title;
alter table public.homepage_sections drop column if exists subtitle;
alter table public.homepage_sections drop column if exists section_type;
alter table public.about_sections drop column if exists title;
alter table public.contact_settings drop column if exists email_address;
alter table public.careers_roles drop column if exists meta;
-- projects.gallery is kept: it holds the case-study gallery (Migration B).
alter table public.services drop column if exists faqs;

-- Replace with COMMIT only after explicit approval.
rollback;
