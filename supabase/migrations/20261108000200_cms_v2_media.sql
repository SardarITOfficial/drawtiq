-- =============================================================================
-- Drawtiq CMS · Migration A2 · 20261108000200_cms_v2_media
-- Generated 2026-11-07T21:22:44.013Z by scripts/cms/build-migration-a2.mjs
--
-- ADDITIVE ONLY, safe to re-run. Run after Migration A, in the SQL editor.
-- Fills project cover images, service hover previews and case-study hero
-- lines with what the site shows today, only where the database is empty.
-- Then raises the CMS v2 marker to level 2.
-- Afterwards run supabase/manual/20261108000200_cms_v2_media.verify.sql.
-- =============================================================================

begin;

-- Case-study hero line, now editable per project (nullable; empty = the summary is used).
alter table public.projects add column if not exists lead text;

-- northstar: cover image shown today
update public.projects set cover_image_path = '/assets/work/northstar.svg'
where slug = 'northstar' and coalesce(cover_image_path, '') = '';

-- northstar: hero line shown today (only while the summary is still the built-in one)
update public.projects set lead = 'A calmer, clearer way to understand your financial picture and take the next step with confidence.'
where slug = 'northstar' and coalesce(lead, '') = '' and summary = 'Making money feel a little more human.';

-- bloomwell: cover image shown today
update public.projects set cover_image_path = '/assets/work/bloomwell.svg'
where slug = 'bloomwell' and coalesce(cover_image_path, '') = '';

-- bloomwell: hero line shown today (only while the summary is still the built-in one)
update public.projects set lead = 'An approachable visual identity and digital experience for everyday wellbeing.'
where slug = 'bloomwell' and coalesce(lead, '') = '' and summary = 'A brighter identity for everyday wellbeing.';

-- form-object: cover image shown today
update public.projects set cover_image_path = '/assets/work/form-object.svg'
where slug = 'form-object' and coalesce(cover_image_path, '') = '';

-- form-object: hero line shown today (only while the summary is still the built-in one)
update public.projects set lead = 'A considered visual world for everyday objects that deserve a little more thought.'
where slug = 'form-object' and coalesce(lead, '') = '' and summary = 'Giving useful things a point of view.';

-- orbit: cover image shown today
update public.projects set cover_image_path = '/assets/work/orbit.svg'
where slug = 'orbit' and coalesce(cover_image_path, '') = '';

-- orbit: hero line shown today (only while the summary is still the built-in one)
update public.projects set lead = 'A more coherent workspace experience designed to help teams understand what needs attention.'
where slug = 'orbit' and coalesce(lead, '') = '' and summary = 'Less admin. More momentum.';

-- goodkind: cover image shown today
update public.projects set cover_image_path = '/assets/work/goodkind.svg'
where slug = 'goodkind' and coalesce(cover_image_path, '') = '';

-- goodkind: hero line shown today (only while the summary is still the built-in one)
update public.projects set lead = 'A warm, flexible identity direction for a purpose-led community brand.'
where slug = 'goodkind' and coalesce(lead, '') = '' and summary = 'A warmer voice for a purpose-led brand.';

-- field-notes: cover image shown today
update public.projects set cover_image_path = '/assets/work/field-notes.svg'
where slug = 'field-notes' and coalesce(cover_image_path, '') = '';

-- field-notes: hero line shown today (only while the summary is still the built-in one)
update public.projects set lead = 'An editorial design concept for sharing ideas, observations, and work in progress.'
where slug = 'field-notes' and coalesce(lead, '') = '' and summary = 'A visual language for ideas in progress.';

-- ui-ux-design: hover preview shown today
update public.services set preview_path = '/assets/services/ui-ux.svg'
where slug = 'ui-ux-design' and coalesce(preview_path, '') = '';

-- digital-product-design: hover preview shown today
update public.services set preview_path = '/assets/services/digital-product.svg'
where slug = 'digital-product-design' and coalesce(preview_path, '') = '';

-- brand-identity: hover preview shown today
update public.services set preview_path = '/assets/services/brand-identity.svg'
where slug = 'brand-identity' and coalesce(preview_path, '') = '';

-- graphic-design: hover preview shown today
update public.services set preview_path = '/assets/services/graphic-design.svg'
where slug = 'graphic-design' and coalesce(preview_path, '') = '';

-- motion-design: hover preview shown today
update public.services set preview_path = '/assets/services/motion-design.svg'
where slug = 'motion-design' and coalesce(preview_path, '') = '';

-- video-editing: hover preview shown today
update public.services set preview_path = '/assets/services/video-editing.svg'
where slug = 'video-editing' and coalesce(preview_path, '') = '';

-- Job application form text (labels, placeholders, consent, messages) as shown today
update public.page_sections
set content = jsonb_set(coalesce(content, '{}'::jsonb), '{form}', '{"heading":"Application","nameLabel":"Full name *","namePlaceholder":"Your name","emailLabel":"Email *","emailPlaceholder":"you@example.com","phoneLabel":"Phone","phonePlaceholder":"Optional","locationLabel":"Location","locationPlaceholder":"City, country","portfolioLabel":"Portfolio link *","portfolioPlaceholder":"https://","linkedinLabel":"LinkedIn","linkedinPlaceholder":"https://linkedin.com/in/…","resumeLabel":"CV / résumé link","resumePlaceholder":"Google Drive, Dropbox, or similar (optional)","letterLabel":"Why this role? *","letterPlaceholder":"A short note about you and the work you are proud of.","consent":"I agree that Drawtiq may store these details to review my application.","submitLabel":"Send application","sendingLabel":"Sending…","hint":"We reply to every application. Your details are only used for hiring.","sentLabel":"Application received","sentHeading":"Thank you. Your application is with us.","sentBody":"A real person reads every application, and we will be in touch about next steps.","sentBodyEmailed":"We have sent a confirmation to your email. A real person reads every application, and we will be in touch about next steps.","otherRolesLabel":"See other open roles"}'::jsonb, true)
where page_key = 'careers-role' and section_key = 'apply' and coalesce(content, '{}'::jsonb) -> 'form' is null;

-- Raise the CMS v2 marker to level 2 (the site stops using built-in images and lines).
update public.page_sections
set content = jsonb_set(coalesce(content, '{}'::jsonb), '{version}', '2'::jsonb, true)
where page_key = 'system' and section_key = 'cms-v2'
  and coalesce((content ->> 'version')::int, 1) < 2;

commit;
