-- =============================================================================
-- Drawtiq CMS · Migration A · 20261108000100_cms_v2_content
-- Generated 2026-11-07T17:02:37.990Z by scripts/cms/build-migration-a.mjs
-- from the content snapshot in .cms-phase0/data.
--
-- ADDITIVE ONLY. Run in the Supabase SQL editor as one transaction.
-- * No row is deleted and no column is dropped.
-- * Content values are only written where the database is EMPTY at run time,
--   using the text the website shows today, so edits are never overwritten.
-- * Safe to re-run: every statement is idempotent.
-- * The final statement adds the CMS v2 marker. Until then the website keeps
--   rendering exactly as before.
--
-- Afterwards run supabase/manual/20261108000100_cms_v2_content.verify.sql.
-- To switch back instantly: step 1 of supabase/manual/20261108000100_cms_v2_content.rollback.sql.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Schema additions (new nullable/defaulted columns, new faqs table)
-- -----------------------------------------------------------------------------
-- Per-project case study fields (stats start empty: Option B).
alter table public.projects add column if not exists project_type text;

alter table public.projects add column if not exists stats jsonb not null default '[]'::jsonb;

alter table public.projects add column if not exists is_concept boolean not null default false;

-- Two people may share a role (e.g. two Brand Designers). No data changes.
alter table public.team_members drop constraint if exists team_members_role_key;

-- One FAQ table for Pricing, Careers and every service page.
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  page_key text not null check (page_key in ('pricing', 'careers', 'service')),
  service_id uuid references public.services(id) on delete cascade,
  question text not null,
  answer text not null,
  order_index integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint faqs_service_scope check ((page_key = 'service') = (service_id is not null))
);

create index if not exists faqs_page_order_idx on public.faqs (page_key, service_id, order_index);

drop trigger if exists faqs_set_updated_at on public.faqs;
create trigger faqs_set_updated_at before update on public.faqs
for each row execute function public.set_updated_at();

-- Same RLS as every other content table: public reads visible rows; Super Admin/Admin/Editor manage.
alter table public.faqs enable row level security;

drop policy if exists "Public can read visible faqs" on public.faqs;
create policy "Public can read visible faqs" on public.faqs
for select to anon, authenticated using (is_visible = true);

drop policy if exists "Admins can manage faqs" on public.faqs;
create policy "Admins can manage faqs" on public.faqs
for all to authenticated
using (public.can_manage_content())
with check (public.can_manage_content());

revoke all on public.faqs from anon;
grant select on public.faqs to anon, authenticated;
grant insert, update, delete on public.faqs to authenticated;

do $$ begin
  if to_regclass('public._cms_tables_needing_updated_at') is not null then
    insert into public._cms_tables_needing_updated_at (table_name) values ('faqs') on conflict (table_name) do nothing;
  end if;
end $$;


-- -----------------------------------------------------------------------------
-- 2. FAQs: copy Pricing and Careers FAQs (same IDs, hidden ones too), seed service FAQs
-- -----------------------------------------------------------------------------
-- pricing_faqs → faqs (originals stay untouched)
insert into public.faqs (id, page_key, question, answer, order_index, is_visible, created_at, updated_at)
select id, 'pricing', question, answer, order_index, is_visible, created_at, updated_at
from public.pricing_faqs
on conflict (id) do nothing;

-- careers_faqs → faqs (originals stay untouched)
insert into public.faqs (id, page_key, question, answer, order_index, is_visible, created_at, updated_at)
select id, 'careers', question, answer, order_index, is_visible, created_at, updated_at
from public.careers_faqs
on conflict (id) do nothing;

-- motion-design: 3 FAQs shown today on /service-motion-design
insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ('service', s.id, 'Can motion work fit an existing brand?', 'Yes. We start from your current identity and build a motion layer that extends it — same voice, new dimension.', 1, true),
  ('service', s.id, 'Which formats will we receive?', 'Deliverables are shaped to where they live: Lottie or code-ready assets for product, and MP4, WebM, or ProRes for film and social.', 2, true),
  ('service', s.id, 'How do you keep animation performant?', 'We design for 60fps on real devices, keep easing and structure simple, and test on lower-powered hardware before handoff.', 3, true)
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = 'motion-design'
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);

-- graphic-design: 3 FAQs shown today on /service-graphic-design
insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ('service', s.id, 'How long does a typical project take?', 'It depends on scope, decision-making, and the number of deliverables. After an initial conversation, we’ll recommend a realistic timeline and milestones.', 1, true),
  ('service', s.id, 'Can you work with our existing brand or product?', 'Yes. We can extend an existing system, improve a specific experience, or help establish a new direction where needed.', 2, true),
  ('service', s.id, 'What do you need to get started?', 'A short conversation about your goals, audience, timeline, and constraints is enough to begin. We can help shape the brief together.', 3, true)
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = 'graphic-design'
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);

-- ui-ux-design: 3 FAQs shown today on /service-ui-ux
insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ('service', s.id, 'How long does a typical project take?', 'It depends on scope, decision-making, and the number of deliverables. After an initial conversation, we’ll recommend a realistic timeline and milestones.', 1, true),
  ('service', s.id, 'Can you work with our existing brand or product?', 'Yes. We can extend an existing system, improve a specific experience, or help establish a new direction where needed.', 2, true),
  ('service', s.id, 'What do you need to get started?', 'A short conversation about your goals, audience, timeline, and constraints is enough to begin. We can help shape the brief together.', 3, true)
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = 'ui-ux-design'
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);

-- digital-product-design: 3 FAQs shown today on /service-ui-ux
insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ('service', s.id, 'How long does a typical project take?', 'It depends on scope, decision-making, and the number of deliverables. After an initial conversation, we’ll recommend a realistic timeline and milestones.', 1, true),
  ('service', s.id, 'Can you work with our existing brand or product?', 'Yes. We can extend an existing system, improve a specific experience, or help establish a new direction where needed.', 2, true),
  ('service', s.id, 'What do you need to get started?', 'A short conversation about your goals, audience, timeline, and constraints is enough to begin. We can help shape the brief together.', 3, true)
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = 'digital-product-design'
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);

-- brand-identity: 3 FAQs shown today on /service-graphic-design
insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ('service', s.id, 'How long does a typical project take?', 'It depends on scope, decision-making, and the number of deliverables. After an initial conversation, we’ll recommend a realistic timeline and milestones.', 1, true),
  ('service', s.id, 'Can you work with our existing brand or product?', 'Yes. We can extend an existing system, improve a specific experience, or help establish a new direction where needed.', 2, true),
  ('service', s.id, 'What do you need to get started?', 'A short conversation about your goals, audience, timeline, and constraints is enough to begin. We can help shape the brief together.', 3, true)
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = 'brand-identity'
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);

-- video-editing: 3 FAQs shown today on /service-video-editing
insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ('service', s.id, 'Do you work from our existing footage?', 'Absolutely. Send us the raw files and a little context, and we will shape the story from what you already have.', 1, true),
  ('service', s.id, 'Can you handle a full shoot-to-edit project?', 'We can lead the edit and post-production, and bring trusted collaborators in for filming when the project needs it.', 2, true),
  ('service', s.id, 'How many revisions are included?', 'Every engagement includes structured review rounds. We share work early so feedback stays focused and the final cut lands fast.', 3, true)
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = 'video-editing'
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);


-- -----------------------------------------------------------------------------
-- 3. page_sections: create missing sections and fill missing fields with today's text
-- -----------------------------------------------------------------------------
-- careers-role/apply: new record with the copy shown today (app/(drawtiq)/careers/[slug]/apply/page.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('careers-role', 'apply', '{"eyebrow":"Apply","lead":"Tell us a little about you and share your work. It takes about five minutes.","stepsLabel":"What happens next","steps":["We read your application properly.","If it is a fit, we set up a relaxed call.","A small, paid challenge, then a quick decision."]}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- careers-role/shared: new record with the copy shown today (app/(drawtiq)/careers/[slug]/page.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('careers-role', 'shared', '{"eyebrow":"Careers / Open role","typeLabel":"Type","locationLabel":"Location","statusLabel":"Status","openStatus":"Accepting applications","closedStatus":"Applications closed","aboutEyebrow":"01 / The role","aboutHeading":"What you will do.","responsibilitiesEyebrow":"02 / Responsibilities","responsibilitiesHeading":"Your work, day to day.","requirementsEyebrow":"03 / Requirements","requirementsHeading":"What you bring.","niceEyebrow":"04 / Nice to have","niceHeading":"Bonus points.","hiringEyebrow":"How hiring works","hiringHeading":"A clear, <em>human process.</em>","applyLabel":"Apply for this role","closedNote":"This role is not accepting applications right now. You are still welcome to send us your portfolio.","ctaHeading":"Sound like you?","ctaBody":"Send your portfolio and a short note. A real person reads every application.","backLabel":"← All open roles"}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- global/footer-modern: new record with the copy shown today (app/(drawtiq)/layout.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('global', 'footer-modern', '{"eyebrow":"Have a project in mind?","heading":"Let’s make something","emphasis":"worth using.","ctaLabel":"Start a project","ctaHref":"/contact","status":"Booking new projects","marquee":["Brand identity","Product design","Motion design","Video editing","Web development","Design systems"],"exploreLabel":"Explore","companyLabel":"Studio","connectLabel":"Connect","wordmark":"Drawtiq"}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- team/hero: new record with the copy shown today (app/(drawtiq)/team/page.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('team', 'hero', '{"eyebrow":"The team","heading":"The people behind<br /><em>the pixels.</em>","lead":"One small studio: designers, motion artists, editors and engineers who work on your project from first sketch to launch."}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- team/teams: new record with the copy shown today (app/(drawtiq)/team/page.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('team', 'teams', '{"eyebrow":"Our teams","items":[{"name":"Product","body":"Research, UX and interface design."},{"name":"Brand","body":"Identity, systems and graphic design."},{"name":"Motion","body":"Animation for brands and products."},{"name":"Video","body":"Editing, colour and sound."},{"name":"Engineering","body":"Front-end builds with real craft."}]}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- team/people: new record with the copy shown today (app/(drawtiq)/team/page.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('team', 'people', '{"eyebrow":"Meet the people","heading":"Small team. <em>Senior hands.</em>","note":"Hover a name to meet them."}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- team/cta: new record with the copy shown today (app/(drawtiq)/team/page.tsx)
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('team', 'cta', '{"heading":"Want to make things with us?","paragraph":"See the roles we are hiring for, or tell us about the work you love to make.","button":{"label":"See open roles","href":"/careers"}}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

-- Logo: global/site.logoPath ← global_settings.logo_path (Editors and Admins keep access)
update public.page_sections ps
set content = jsonb_set(coalesce(ps.content, '{}'::jsonb), '{logoPath}', to_jsonb(gs.logo_path), true)
from public.global_settings gs
where gs.id = '00000000-0000-0000-0000-000000000001'
  and ps.page_key = 'global' and ps.section_key = 'site'
  and coalesce(ps.content ->> 'logoPath', '') = ''
  and coalesce(gs.logo_path, '') <> '';

-- Logo: global/site.footerLogoPath ← global_settings.footer_logo_path (Editors and Admins keep access)
update public.page_sections ps
set content = jsonb_set(coalesce(ps.content, '{}'::jsonb), '{footerLogoPath}', to_jsonb(gs.footer_logo_path), true)
from public.global_settings gs
where gs.id = '00000000-0000-0000-0000-000000000001'
  and ps.page_key = 'global' and ps.section_key = 'site'
  and coalesce(ps.content ->> 'footerLogoPath', '') = ''
  and coalesce(gs.footer_logo_path, '') <> '';


-- -----------------------------------------------------------------------------
-- 4. homepage_sections: move column text into content, fill gaps, headline, featured work
-- -----------------------------------------------------------------------------
-- work-section.heading ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Thoughtful work.<br /><em>Made to be used.</em>"'::jsonb, true)
where section_key = 'work-section' and (coalesce(content, '{}'::jsonb) #>> '{"heading"}' is null or coalesce(content, '{}'::jsonb) #>> '{"heading"}' = '' or coalesce(content, '{}'::jsonb) #> '{"heading"}' = '[]'::jsonb);

-- work-section.eyebrow ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"eyebrow"}', '"01 / Selected work"'::jsonb, true)
where section_key = 'work-section' and (coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' is null or coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' = '' or coalesce(content, '{}'::jsonb) #> '{"eyebrow"}' = '[]'::jsonb);

-- services-section.heading ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Good thinking.<br /><em>Made useful.</em>"'::jsonb, true)
where section_key = 'services-section' and (coalesce(content, '{}'::jsonb) #>> '{"heading"}' is null or coalesce(content, '{}'::jsonb) #>> '{"heading"}' = '' or coalesce(content, '{}'::jsonb) #> '{"heading"}' = '[]'::jsonb);

-- services-section.eyebrow ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"eyebrow"}', '"02 / What we do"'::jsonb, true)
where section_key = 'services-section' and (coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' is null or coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' = '' or coalesce(content, '{}'::jsonb) #> '{"eyebrow"}' = '[]'::jsonb);

-- services-section.tagsFallback
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"tagsFallback"}', '"Strategy · Design · Delivery"'::jsonb, true)
where section_key = 'services-section' and coalesce(content, '{}'::jsonb) #> '{"tagsFallback"}' is null;

-- process-section.heading ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Clear process.<br /><em>No black boxes.</em>"'::jsonb, true)
where section_key = 'process-section' and (coalesce(content, '{}'::jsonb) #>> '{"heading"}' is null or coalesce(content, '{}'::jsonb) #>> '{"heading"}' = '' or coalesce(content, '{}'::jsonb) #> '{"heading"}' = '[]'::jsonb);

-- process-section.eyebrow ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"eyebrow"}', '"03 / How we work"'::jsonb, true)
where section_key = 'process-section' and (coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' is null or coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' = '' or coalesce(content, '{}'::jsonb) #> '{"eyebrow"}' = '[]'::jsonb);

-- studio-section.heading ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Not just how it looks.<br /><em>How it works.</em>"'::jsonb, true)
where section_key = 'studio-section' and (coalesce(content, '{}'::jsonb) #>> '{"heading"}' is null or coalesce(content, '{}'::jsonb) #>> '{"heading"}' = '' or coalesce(content, '{}'::jsonb) #> '{"heading"}' = '[]'::jsonb);

-- studio-section.eyebrow ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"eyebrow"}', '"04 / The studio"'::jsonb, true)
where section_key = 'studio-section' and (coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' is null or coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' = '' or coalesce(content, '{}'::jsonb) #> '{"eyebrow"}' = '[]'::jsonb);

-- studio-section.valuesTitle
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"valuesTitle"}', '"How we work with you"'::jsonb, true)
where section_key = 'studio-section' and coalesce(content, '{}'::jsonb) #> '{"valuesTitle"}' is null;

-- studio-section.linkLabel
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"linkLabel"}', '"Meet the studio"'::jsonb, true)
where section_key = 'studio-section' and coalesce(content, '{}'::jsonb) #> '{"linkLabel"}' is null;

-- studio-section.linkHref
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"linkHref"}', '"/about"'::jsonb, true)
where section_key = 'studio-section' and coalesce(content, '{}'::jsonb) #> '{"linkHref"}' is null;

-- studio-section.artIndex
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"artIndex"}', '"DRAWING NO. 008"'::jsonb, true)
where section_key = 'studio-section' and coalesce(content, '{}'::jsonb) #> '{"artIndex"}' is null;

-- studio-section.artCaption
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"artCaption"}', '"FORM / FUNCTION / FEELING"'::jsonb, true)
where section_key = 'studio-section' and coalesce(content, '{}'::jsonb) #> '{"artCaption"}' is null;

-- studio-section.stamp
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"stamp"}', '"A little<br />more thought<br />goes a long way."'::jsonb, true)
where section_key = 'studio-section' and coalesce(content, '{}'::jsonb) #> '{"stamp"}' is null;

-- testimonials.eyebrow ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"eyebrow"}', '"05 / What we aim for"'::jsonb, true)
where section_key = 'testimonials' and (coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' is null or coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' = '' or coalesce(content, '{}'::jsonb) #> '{"eyebrow"}' = '[]'::jsonb);

-- testimonials.attribution
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"attribution"}', '"Studio note · Drawtiq"'::jsonb, true)
where section_key = 'testimonials' and coalesce(content, '{}'::jsonb) #> '{"attribution"}' is null;

-- insights-section.heading ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Notes from<br /><em>the work.</em>"'::jsonb, true)
where section_key = 'insights-section' and (coalesce(content, '{}'::jsonb) #>> '{"heading"}' is null or coalesce(content, '{}'::jsonb) #>> '{"heading"}' = '' or coalesce(content, '{}'::jsonb) #> '{"heading"}' = '[]'::jsonb);

-- insights-section.eyebrow ← column (as rendered today)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"eyebrow"}', '"06 / Notes from the studio"'::jsonb, true)
where section_key = 'insights-section' and (coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' is null or coalesce(content, '{}'::jsonb) #>> '{"eyebrow"}' = '' or coalesce(content, '{}'::jsonb) #> '{"eyebrow"}' = '[]'::jsonb);

-- insights-section.cardLinkLabel
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"cardLinkLabel"}', '"Read the note"'::jsonb, true)
where section_key = 'insights-section' and coalesce(content, '{}'::jsonb) #> '{"cardLinkLabel"}' is null;

-- insights-section.ctaHeading
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"ctaHeading"}', '"Want this thinking on your product?"'::jsonb, true)
where section_key = 'insights-section' and coalesce(content, '{}'::jsonb) #> '{"ctaHeading"}' is null;

-- insights-section.ctaBody
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"ctaBody"}', '"Tell us what you''re working on and we''ll bring the questions."'::jsonb, true)
where section_key = 'insights-section' and coalesce(content, '{}'::jsonb) #> '{"ctaBody"}' is null;

-- insights-section.ctaLabel
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"ctaLabel"}', '"Start a project"'::jsonb, true)
where section_key = 'insights-section' and coalesce(content, '{}'::jsonb) #> '{"ctaLabel"}' is null;

-- insights-section.ctaHref
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"ctaHref"}', '"/contact"'::jsonb, true)
where section_key = 'insights-section' and coalesce(content, '{}'::jsonb) #> '{"ctaHref"}' is null;

-- Main headline moves to the visible hero section
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Make it <span class=\"headline-outline\">meaningful.</span><br />Make it <em>move.</em>"'::jsonb, true)
where section_key = 'showcase-light' and (coalesce(content, '{}'::jsonb) #>> '{"heading"}' is null or coalesce(content, '{}'::jsonb) #>> '{"heading"}' = '' or coalesce(content, '{}'::jsonb) #> '{"heading"}' = '[]'::jsonb);

-- studio value 01
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"values",0,"text"}', '"We ask about your users and goals before we design, so we solve the real problem."'::jsonb, true)
where section_key = 'studio-section' and (coalesce(content, '{}'::jsonb) #>> '{"values",0,"text"}' is null or coalesce(content, '{}'::jsonb) #>> '{"values",0,"text"}' = '' or coalesce(content, '{}'::jsonb) #> '{"values",0,"text"}' = '[]'::jsonb);

-- studio value 02
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"values",1,"text"}', '"Clear updates, honest answers and decisions you can follow."'::jsonb, true)
where section_key = 'studio-section' and (coalesce(content, '{}'::jsonb) #>> '{"values",1,"text"}' is null or coalesce(content, '{}'::jsonb) #>> '{"values",1,"text"}' = '' or coalesce(content, '{}'::jsonb) #> '{"values",1,"text"}' = '[]'::jsonb);

-- studio value 03
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"values",2,"text"}', '"Spacing, states and edge cases get the same attention as the hero."'::jsonb, true)
where section_key = 'studio-section' and (coalesce(content, '{}'::jsonb) #>> '{"values",2,"text"}' is null or coalesce(content, '{}'::jsonb) #>> '{"values",2,"text"}' = '' or coalesce(content, '{}'::jsonb) #> '{"values",2,"text"}' = '[]'::jsonb);

-- Featured work shown today: mavryqo-ecommerce-brand-identity, bloomwell, form-object, orbit (runs only before the switch)
update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{featuredProjects}', '["mavryqo-ecommerce-brand-identity","bloomwell","form-object","orbit"]'::jsonb, true)
where section_key = 'work-section' and not exists (select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2');

-- Sections never shown on the homepage are marked hidden (records kept).
update public.homepage_sections set is_visible = false
where section_key in ('hero', 'trust-strip', 'contact-section') and is_visible = true and not exists (select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2');


-- -----------------------------------------------------------------------------
-- 5. about_sections: fill gaps with the text the page shows today
-- -----------------------------------------------------------------------------
-- about/hero.heading
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Not just how it looks.<br /><em>How it works.</em>"'::jsonb, true)
where section_key = 'hero' and coalesce(content, '{}'::jsonb) #> '{"heading"}' is null;

-- about/point-of-view.heading
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Curiosity, plain talk, and <em>care.</em>"'::jsonb, true)
where section_key = 'point-of-view' and coalesce(content, '{}'::jsonb) #> '{"heading"}' is null;

-- about/values.heading
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"A few things we <em>believe.</em>"'::jsonb, true)
where section_key = 'values' and coalesce(content, '{}'::jsonb) #> '{"heading"}' is null;

-- about/team.heading
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Small team. <em>Long attention spans.</em>"'::jsonb, true)
where section_key = 'team' and coalesce(content, '{}'::jsonb) #> '{"heading"}' is null;

-- about/studio-band.width
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"width"}', '2752'::jsonb, true)
where section_key = 'studio-band' and coalesce(content, '{}'::jsonb) #> '{"width"}' is null;

-- about/studio-band.height
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"height"}', '1536'::jsonb, true)
where section_key = 'studio-band' and coalesce(content, '{}'::jsonb) #> '{"height"}' is null;

-- about/studio-band.alt
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"alt"}', '"Inside the Drawtiq studio: a bright workspace with desks, plants, and the Drawtiq logo and slogan on the wall."'::jsonb, true)
where section_key = 'studio-band' and coalesce(content, '{}'::jsonb) #> '{"alt"}' is null;

-- about/studio-band.captionIndex
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"captionIndex"}', '"The studio, in real life"'::jsonb, true)
where section_key = 'studio-band' and coalesce(content, '{}'::jsonb) #> '{"captionIndex"}' is null;

-- about/studio-band.captionText
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"captionText"}', '"Better design. Bigger tomorrow."'::jsonb, true)
where section_key = 'studio-band' and coalesce(content, '{}'::jsonb) #> '{"captionText"}' is null;

-- about/cta.heading
update public.about_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{"heading"}', '"Good work starts with a good question."'::jsonb, true)
where section_key = 'cta' and coalesce(content, '{}'::jsonb) #> '{"heading"}' is null;


-- -----------------------------------------------------------------------------
-- 6. services: own detail content for all six services
-- -----------------------------------------------------------------------------
-- motion-design: hero title (shown today on /service-motion-design)
update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"heroTitle"}', '"Make the idea move."'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"heroTitle"}' = '[]'::jsonb);

update public.services set intro = 'We use motion to explain, guide, and give a brand a signature way of arriving on screen.'
where slug = 'motion-design' and coalesce(intro, '') = '';

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"number"}', '"05"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"number"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"number"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"number"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingPrefix"}', '"Motion that explains, not just"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingPrefix"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingEmphasis"}', '"entertains."'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingEmphasis"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introParagraphs"}', '["Motion is the part of a design people feel before they can name it. We treat it as a language: every transition should answer a question, show a relationship, or reward an action.","From a single loading state to a full campaign film, we keep the movement purposeful, performant, and unmistakably yours."]'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introParagraphs"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"sectionLabel"}', '"What’s included"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"sectionLabel"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"pair"}', '[{"number":"01 / DESIGN","title":"Define the motion language","body":"We agree on timing, easing, and intent so every animation shares one clear personality."},{"number":"02 / DELIVER","title":"Animate & hand off","body":"We produce the sequences and export assets your team can ship and reuse with confidence."}]'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"pair"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"pair"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"pair"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'motion-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","heading"}', '"Need the final cut too?"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","heading"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'motion-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","body"}', '"Explore video editing and post-production with Drawtiq."'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","body"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'motion-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","label"}', '"Explore service"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'motion-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","href"}', '"/service-video-editing"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","href"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'motion-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","label"}', '"See movement in context"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'motion-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","href"}', '"/work"'::jsonb, true)
where slug = 'motion-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","href"}' = '[]'::jsonb);

-- motion-design: deliverables
update public.services set deliverables = '[{"title":"Motion direction","description":"A clear motion language for the brand or product — what moves, how fast, and why it moves at all."},{"title":"Storyboards & style frames","description":"Frame-by-frame planning and key visuals so the sequence is agreed before a single asset is animated."},{"title":"UI & product animation","description":"Transitions, micro-interactions, and state changes that make an interface feel responsive and alive."},{"title":"Brand & logo motion","description":"Animated marks, idents, and openers that give a brand a signature way of arriving on screen."},{"title":"Social & campaign motion","description":"Scroll-stopping loops, explainers, and ad variants designed for every placement and ratio."},{"title":"Motion systems & handoff","description":"Timing, easing, and export-ready assets (Lottie, MP4, WebM) documented for your team to reuse."}]'::jsonb
where slug = 'motion-design' and (deliverables is null or deliverables = '[]'::jsonb);

update public.services set seo_title = 'Motion Design'
where slug = 'motion-design' and coalesce(seo_title, '') = '';

update public.services set seo_description = 'Motion design and animation for digital products, brands, and campaigns by Drawtiq.'
where slug = 'motion-design' and coalesce(seo_description, '') = '';

-- graphic-design: hero title (shown today on /service-graphic-design)
update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"heroTitle"}', '"Make the idea visible."'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"heroTitle"}' = '[]'::jsonb);

update public.services set intro = 'We build identities and graphic systems that hold together across products, campaigns, and the everyday details.'
where slug = 'graphic-design' and coalesce(intro, '') = '';

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"number"}', '"02"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"number"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"number"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"number"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingPrefix"}', '"Graphic Design & Branding that feels"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingPrefix"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingEmphasis"}', '"clear."'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingEmphasis"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introParagraphs"}', '["From the core identity to the everyday assets that bring it to life, we make visual systems that are recognizable, adaptable, and built to work in the real world.","We bring the right amount of structure to each project: enough to make decisions with confidence, and enough curiosity to discover a better answer when one appears."]'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introParagraphs"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"sectionLabel"}', '"What’s included"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"sectionLabel"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"pair"}', '[{"number":"01 / ALIGN","title":"Discover & define","body":"We clarify goals, audiences, constraints, and success criteria before visual decisions begin."},{"number":"02 / MAKE","title":"Design & refine","body":"We explore directions, share work early, and refine the details through feedback and testing."}]'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"pair"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"pair"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"pair"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'graphic-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","heading"}', '"Need a better digital experience?"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","heading"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'graphic-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","body"}', '"Explore UI/UX and digital product design."'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","body"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'graphic-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","label"}', '"Explore service"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'graphic-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","href"}', '"/service-ui-ux"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","href"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'graphic-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","label"}', '"Explore selected work"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'graphic-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","href"}', '"/work"'::jsonb, true)
where slug = 'graphic-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","href"}' = '[]'::jsonb);

-- graphic-design: deliverables
update public.services set deliverables = '[{"title":"Brand direction","description":"A coherent visual direction shaped around positioning, audience, personality, and ambition."},{"title":"Logo & identity system","description":"Distinctive marks, supporting elements, and flexible identity variations."},{"title":"Typography & color","description":"A practical type and color system with rules that keep the brand consistent."},{"title":"Brand guidelines","description":"Clear usage principles, examples, and handoff assets for teams and partners."},{"title":"Campaign & social graphics","description":"Reusable creative assets for launches, campaigns, social channels, and digital promotion."},{"title":"Packaging & editorial","description":"Considered layouts and print-ready artwork for packaging, publications, and collateral."}]'::jsonb
where slug = 'graphic-design' and (deliverables is null or deliverables = '[]'::jsonb);

update public.services set seo_title = 'Graphic Design & Branding'
where slug = 'graphic-design' and coalesce(seo_title, '') = '';

update public.services set seo_description = 'Brand identity, graphic design, and art direction by Drawtiq.'
where slug = 'graphic-design' and coalesce(seo_description, '') = '';

-- ui-ux-design: hero title (shown today on /service-ui-ux)
update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"heroTitle"}', '"Make the complex feel obvious."'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"heroTitle"}' = '[]'::jsonb);

update public.services set intro = 'We design digital products around real people, clear journeys, and the details that make complicated things feel simple.'
where slug = 'ui-ux-design' and coalesce(intro, '') = '';

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"number"}', '"03"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"number"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"number"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"number"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingPrefix"}', '"UI/UX Design that feels"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingPrefix"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingEmphasis"}', '"clear."'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingEmphasis"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introParagraphs"}', '["From early discovery to polished prototypes, our work connects user needs with product goals—so the experience feels intuitive and the interface has a clear purpose.","We bring the right amount of structure to each project: enough to make decisions with confidence, and enough curiosity to discover a better answer when one appears."]'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introParagraphs"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"sectionLabel"}', '"What’s included"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"sectionLabel"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"pair"}', '[{"number":"01 / ALIGN","title":"Discover & define","body":"We clarify goals, audiences, constraints, and success criteria before visual decisions begin."},{"number":"02 / MAKE","title":"Design & refine","body":"We explore directions, share work early, and refine the details through feedback and testing."}]'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"pair"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"pair"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"pair"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'ui-ux-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","heading"}', '"Need a distinctive visual identity?"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","heading"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'ui-ux-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","body"}', '"Explore brand identity and graphic design."'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","body"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'ui-ux-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","label"}', '"Explore service"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'ui-ux-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","href"}', '"/service-graphic-design"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","href"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'ui-ux-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","label"}', '"Explore selected work"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'ui-ux-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","href"}', '"/work"'::jsonb, true)
where slug = 'ui-ux-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","href"}' = '[]'::jsonb);

-- ui-ux-design: deliverables
update public.services set deliverables = '[{"title":"Research & discovery","description":"Stakeholder conversations, user needs, product goals, and a shared definition of success."},{"title":"Information architecture","description":"Content structure, user flows, navigation models, and clear task journeys."},{"title":"Wireframes & interaction","description":"Low- and high-fidelity screens that establish hierarchy, behavior, and key states."},{"title":"Visual interface design","description":"A polished UI system with thoughtful typography, spacing, color, and component patterns."},{"title":"Interactive prototype","description":"Clickable prototypes to communicate intent, validate flows, and support stakeholder alignment."},{"title":"Design system & handoff","description":"Reusable components, usage notes, responsive states, and organized developer handoff."}]'::jsonb
where slug = 'ui-ux-design' and (deliverables is null or deliverables = '[]'::jsonb);

update public.services set seo_title = 'UI/UX Design'
where slug = 'ui-ux-design' and coalesce(seo_title, '') = '';

update public.services set seo_description = 'Research-led UI/UX and digital product design by Drawtiq.'
where slug = 'ui-ux-design' and coalesce(seo_description, '') = '';

-- digital-product-design: hero title (starting content from /service-ui-ux (now its own page))
update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"heroTitle"}', '"Make the tool feel like second nature."'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"heroTitle"}' = '[]'::jsonb);

update public.services set intro = 'We design digital products around real people, clear journeys, and the details that make complicated things feel simple.'
where slug = 'digital-product-design' and coalesce(intro, '') = '';

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"number"}', '"03"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"number"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"number"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"number"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingPrefix"}', '"UI/UX Design that feels"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingPrefix"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingEmphasis"}', '"clear."'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingEmphasis"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introParagraphs"}', '["From early discovery to polished prototypes, our work connects user needs with product goals—so the experience feels intuitive and the interface has a clear purpose.","We bring the right amount of structure to each project: enough to make decisions with confidence, and enough curiosity to discover a better answer when one appears."]'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introParagraphs"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"sectionLabel"}', '"What’s included"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"sectionLabel"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"pair"}', '[{"number":"01 / ALIGN","title":"Discover & define","body":"We clarify goals, audiences, constraints, and success criteria before visual decisions begin."},{"number":"02 / MAKE","title":"Design & refine","body":"We explore directions, share work early, and refine the details through feedback and testing."}]'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"pair"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"pair"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"pair"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'digital-product-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","heading"}', '"Need a distinctive visual identity?"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","heading"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'digital-product-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","body"}', '"Explore brand identity and graphic design."'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","body"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'digital-product-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","label"}', '"Explore service"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'digital-product-design' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","href"}', '"/service-graphic-design"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","href"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'digital-product-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","label"}', '"Explore selected work"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'digital-product-design' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","href"}', '"/work"'::jsonb, true)
where slug = 'digital-product-design' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","href"}' = '[]'::jsonb);

-- digital-product-design: deliverables
update public.services set deliverables = '[{"title":"Research & discovery","description":"Stakeholder conversations, user needs, product goals, and a shared definition of success."},{"title":"Information architecture","description":"Content structure, user flows, navigation models, and clear task journeys."},{"title":"Wireframes & interaction","description":"Low- and high-fidelity screens that establish hierarchy, behavior, and key states."},{"title":"Visual interface design","description":"A polished UI system with thoughtful typography, spacing, color, and component patterns."},{"title":"Interactive prototype","description":"Clickable prototypes to communicate intent, validate flows, and support stakeholder alignment."},{"title":"Design system & handoff","description":"Reusable components, usage notes, responsive states, and organized developer handoff."}]'::jsonb
where slug = 'digital-product-design' and (deliverables is null or deliverables = '[]'::jsonb);

update public.services set seo_title = 'UI/UX Design'
where slug = 'digital-product-design' and coalesce(seo_title, '') = '';

update public.services set seo_description = 'Research-led UI/UX and digital product design by Drawtiq.'
where slug = 'digital-product-design' and coalesce(seo_description, '') = '';

-- brand-identity: hero title (starting content from /service-graphic-design (now its own page))
update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"heroTitle"}', '"Look like you mean it."'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"heroTitle"}' = '[]'::jsonb);

update public.services set intro = 'We build identities and graphic systems that hold together across products, campaigns, and the everyday details.'
where slug = 'brand-identity' and coalesce(intro, '') = '';

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"number"}', '"04"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"number"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"number"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"number"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingPrefix"}', '"Graphic Design & Branding that feels"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingPrefix"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingEmphasis"}', '"clear."'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingEmphasis"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introParagraphs"}', '["From the core identity to the everyday assets that bring it to life, we make visual systems that are recognizable, adaptable, and built to work in the real world.","We bring the right amount of structure to each project: enough to make decisions with confidence, and enough curiosity to discover a better answer when one appears."]'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introParagraphs"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"sectionLabel"}', '"What’s included"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"sectionLabel"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"pair"}', '[{"number":"01 / ALIGN","title":"Discover & define","body":"We clarify goals, audiences, constraints, and success criteria before visual decisions begin."},{"number":"02 / MAKE","title":"Design & refine","body":"We explore directions, share work early, and refine the details through feedback and testing."}]'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"pair"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"pair"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"pair"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'brand-identity' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","heading"}', '"Need a better digital experience?"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","heading"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'brand-identity' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","body"}', '"Explore UI/UX and digital product design."'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","body"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'brand-identity' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","label"}', '"Explore service"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'brand-identity' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","href"}', '"/service-ui-ux"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","href"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'brand-identity' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","label"}', '"Explore selected work"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'brand-identity' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","href"}', '"/work"'::jsonb, true)
where slug = 'brand-identity' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","href"}' = '[]'::jsonb);

-- brand-identity: deliverables
update public.services set deliverables = '[{"title":"Brand direction","description":"A coherent visual direction shaped around positioning, audience, personality, and ambition."},{"title":"Logo & identity system","description":"Distinctive marks, supporting elements, and flexible identity variations."},{"title":"Typography & color","description":"A practical type and color system with rules that keep the brand consistent."},{"title":"Brand guidelines","description":"Clear usage principles, examples, and handoff assets for teams and partners."},{"title":"Campaign & social graphics","description":"Reusable creative assets for launches, campaigns, social channels, and digital promotion."},{"title":"Packaging & editorial","description":"Considered layouts and print-ready artwork for packaging, publications, and collateral."}]'::jsonb
where slug = 'brand-identity' and (deliverables is null or deliverables = '[]'::jsonb);

update public.services set seo_title = 'Graphic Design & Branding'
where slug = 'brand-identity' and coalesce(seo_title, '') = '';

update public.services set seo_description = 'Brand identity, graphic design, and art direction by Drawtiq.'
where slug = 'brand-identity' and coalesce(seo_description, '') = '';

-- video-editing: hero title (shown today on /service-video-editing)
update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"heroTitle"}', '"Find the story in the footage."'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"heroTitle"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"heroTitle"}' = '[]'::jsonb);

update public.services set intro = 'The shoot gives you footage. The edit decides what it means. We shape raw material into films that hold attention and land the point.'
where slug = 'video-editing' and coalesce(intro, '') = '';

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"number"}', '"06"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"number"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"number"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"number"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingPrefix"}', '"An edit that makes people"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingPrefix"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingPrefix"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introHeadingEmphasis"}', '"stay."'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introHeadingEmphasis"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introHeadingEmphasis"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"introParagraphs"}', '["Good video is not a filming problem — it is a story problem. We start with structure, decide what the piece is about, and cut until only the essential remains.","Then we finish it: colour, sound, and titles that make the story feel considered from first frame to last, on every screen it will play."]'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"introParagraphs"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"introParagraphs"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"sectionLabel"}', '"What’s included"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"sectionLabel"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"sectionLabel"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"pair"}', '[{"number":"01 / ASSEMBLE","title":"Structure the story","body":"We log, select, and assemble a rough cut that reveals what the film wants to be."},{"number":"02 / FINISH","title":"Colour, sound & delivery","body":"We polish the picture and mix, then deliver every format your channels need."}]'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"pair"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"pair"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"pair"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'video-editing' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","heading"}', '"Want movement baked in?"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","heading"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","heading"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'video-editing' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","body"}', '"Explore motion design and animation with Drawtiq."'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","body"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","body"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'video-editing' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","label"}', '"Explore service"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta"}', '{}'::jsonb, true)
where slug = 'video-editing' and coalesce(detail, '{}'::jsonb) #> '{"cta"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"cta","href"}', '"/service-motion-design"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"cta","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"cta","href"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'video-editing' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","label"}', '"See the work"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","label"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","label"}' = '[]'::jsonb);

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore"}', '{}'::jsonb, true)
where slug = 'video-editing' and coalesce(detail, '{}'::jsonb) #> '{"explore"}' is null;

update public.services set detail = jsonb_set(coalesce(detail, '{}'::jsonb), '{"explore","href"}', '"/work"'::jsonb, true)
where slug = 'video-editing' and (coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' is null or coalesce(detail, '{}'::jsonb) #>> '{"explore","href"}' = '' or coalesce(detail, '{}'::jsonb) #> '{"explore","href"}' = '[]'::jsonb);

-- video-editing: deliverables
update public.services set deliverables = '[{"title":"Story & structure edit","description":"We find the spine of the film — what it is really about — and cut everything that does not serve it."},{"title":"Pacing & rhythm","description":"The cut that makes people stay: timing, pauses, and momentum shaped to the audience and the platform."},{"title":"Color grading","description":"A consistent look that supports the story and makes footage from every source feel like one film."},{"title":"Sound design & mix","description":"Clean dialogue, considered music, and texture that carries the emotion half of the picture."},{"title":"Titles & motion graphics","description":"Lower thirds, captions, and animated type that match your brand and stay readable at any size."},{"title":"Social cutdowns & formats","description":"Square, vertical, and wide edits designed natively for each placement — not just resized after the fact."}]'::jsonb
where slug = 'video-editing' and (deliverables is null or deliverables = '[]'::jsonb);

update public.services set seo_title = 'Video Editing'
where slug = 'video-editing' and coalesce(seo_title, '') = '';

update public.services set seo_description = 'Video editing, colour, sound, and motion graphics for brands and campaigns by Drawtiq.'
where slug = 'video-editing' and coalesce(seo_description, '') = '';


-- -----------------------------------------------------------------------------
-- 7. careers_roles: job descriptions and type/location shown today
-- -----------------------------------------------------------------------------
-- motion-designer: job page text shown today
update public.careers_roles set description = 'You will bring brands and interfaces to life with motion that explains, guides, and delights, from product micro-interactions to launch films.'
where id = '24daef55-fc58-4ebc-aa1d-92d34595c3f0' and coalesce(description, '') = '';

update public.careers_roles set responsibilities = 'Design and animate brand motion systems, product animations, and social content
Storyboard and pitch motion concepts with the team
Deliver production-ready files for web, product, and video'
where id = '24daef55-fc58-4ebc-aa1d-92d34595c3f0' and coalesce(responsibilities, '') = '';

update public.careers_roles set requirements = '3+ years of motion design experience
Expert After Effects skills and a strong sense of timing
A reel that shows both brand and UI motion'
where id = '24daef55-fc58-4ebc-aa1d-92d34595c3f0' and coalesce(requirements, '') = '';

update public.careers_roles set nice_to_have = 'Cinema 4D, Blender, or Rive experience
Lottie or code-based animation experience'
where id = '24daef55-fc58-4ebc-aa1d-92d34595c3f0' and coalesce(nice_to_have, '') = '';

-- motion-designer: type/location from "Contract · Remote"
update public.careers_roles set employment_type = 'Contract'
where id = '24daef55-fc58-4ebc-aa1d-92d34595c3f0' and coalesce(employment_type, '') = '';

update public.careers_roles set location = 'Remote'
where id = '24daef55-fc58-4ebc-aa1d-92d34595c3f0' and coalesce(location, '') = '';

-- senior-product-designer: job page text shown today
update public.careers_roles set description = 'You will own product design for a small number of partner teams at a time, from the first research conversation to the last pixel of the shipped interface.

You will work closely with our design engineers and motion designers, so the work you design is the work that ships.'
where id = '61a44e45-cee2-403d-80ba-94cba5fee259' and coalesce(description, '') = '';

update public.careers_roles set responsibilities = 'Lead discovery: interviews, audits, and mapping the problem with the partner team
Design flows, wireframes, and high-fidelity, motion-ready interfaces
Build and extend design systems that teams can actually maintain
Present work clearly and make confident, well-argued design decisions
Review builds with engineers and push for quality until launch'
where id = '61a44e45-cee2-403d-80ba-94cba5fee259' and coalesce(responsibilities, '') = '';

update public.careers_roles set requirements = '5+ years designing digital products, with shipped work you can walk us through
Strong interaction, visual, and systems design skills
Fluency in Figma and comfort prototyping interactions
Clear written and spoken English for remote collaboration'
where id = '61a44e45-cee2-403d-80ba-94cba5fee259' and coalesce(requirements, '') = '';

update public.careers_roles set nice_to_have = 'Experience with motion or front-end code
Background working in a studio or agency'
where id = '61a44e45-cee2-403d-80ba-94cba5fee259' and coalesce(nice_to_have, '') = '';

-- senior-product-designer: type/location from "Full-time · Remote (EU/US overlap)"
update public.careers_roles set employment_type = 'Full-time'
where id = '61a44e45-cee2-403d-80ba-94cba5fee259' and coalesce(employment_type, '') = '';

update public.careers_roles set location = 'Remote (EU/US overlap)'
where id = '61a44e45-cee2-403d-80ba-94cba5fee259' and coalesce(location, '') = '';

-- brand-designer: job page text shown today
update public.careers_roles set description = 'You will shape brand identities that hold together everywhere: products, campaigns, packaging, and the small everyday details.'
where id = '72e9d416-7653-4edf-81e6-a7c1613699e6' and coalesce(description, '') = '';

update public.careers_roles set responsibilities = 'Develop brand strategy into identity concepts, logos, and visual systems
Create guidelines and toolkits that partner teams can use with confidence
Apply identities across digital, print, and social touchpoints
Collaborate with motion and product designers on brand expression'
where id = '72e9d416-7653-4edf-81e6-a7c1613699e6' and coalesce(responsibilities, '') = '';

update public.careers_roles set requirements = '3+ years of brand or identity design experience
A portfolio showing complete identity systems, not just logos
Strong typography, layout, and colour judgement'
where id = '72e9d416-7653-4edf-81e6-a7c1613699e6' and coalesce(requirements, '') = '';

update public.careers_roles set nice_to_have = 'Illustration, lettering, or 3D skills
Experience with motion branding'
where id = '72e9d416-7653-4edf-81e6-a7c1613699e6' and coalesce(nice_to_have, '') = '';

-- brand-designer: type/location from "Full-time · Remote"
update public.careers_roles set employment_type = 'Full-time'
where id = '72e9d416-7653-4edf-81e6-a7c1613699e6' and coalesce(employment_type, '') = '';

update public.careers_roles set location = 'Remote'
where id = '72e9d416-7653-4edf-81e6-a7c1613699e6' and coalesce(location, '') = '';

-- video-editor: job page text shown today
update public.careers_roles set description = 'You will cut story-first films and social edits, from the first assembly through colour, sound, and final delivery.'
where id = '89b78af1-403c-4638-a264-9366829dd5f4' and coalesce(description, '') = '';

update public.careers_roles set responsibilities = 'Edit brand films, case-study videos, and social cut-downs
Shape story and pacing with the creative lead
Handle colour, sound mix, captions, and exports for every platform'
where id = '89b78af1-403c-4638-a264-9366829dd5f4' and coalesce(responsibilities, '') = '';

update public.careers_roles set requirements = '3+ years of professional editing experience
Expert Premiere Pro or DaVinci Resolve skills
A reel that shows storytelling, not just effects'
where id = '89b78af1-403c-4638-a264-9366829dd5f4' and coalesce(requirements, '') = '';

update public.careers_roles set nice_to_have = 'Motion graphics skills
Colour grading experience'
where id = '89b78af1-403c-4638-a264-9366829dd5f4' and coalesce(nice_to_have, '') = '';

-- video-editor: type/location from "Contract · Remote"
update public.careers_roles set employment_type = 'Contract'
where id = '89b78af1-403c-4638-a264-9366829dd5f4' and coalesce(employment_type, '') = '';

update public.careers_roles set location = 'Remote'
where id = '89b78af1-403c-4638-a264-9366829dd5f4' and coalesce(location, '') = '';

-- design-engineer: job page text shown today
update public.careers_roles set description = 'You will build the front-ends our designers imagine: accessible, fast, and animated with real craft.'
where id = 'fc2407a5-aa69-4de2-9b83-65f153b3ac4f' and coalesce(description, '') = '';

update public.careers_roles set responsibilities = 'Build marketing sites and product interfaces with React and Next.js
Implement motion and interaction with care for performance
Turn design systems into reusable, well-documented components
Own accessibility, Core Web Vitals, and cross-browser quality'
where id = 'fc2407a5-aa69-4de2-9b83-65f153b3ac4f' and coalesce(responsibilities, '') = '';

update public.careers_roles set requirements = '3+ years of front-end engineering experience
Strong TypeScript, React, and CSS skills
An eye for design detail and motion'
where id = 'fc2407a5-aa69-4de2-9b83-65f153b3ac4f' and coalesce(requirements, '') = '';

update public.careers_roles set nice_to_have = 'GSAP, Framer Motion, or WebGL experience
Headless CMS and Supabase experience'
where id = 'fc2407a5-aa69-4de2-9b83-65f153b3ac4f' and coalesce(nice_to_have, '') = '';

-- design-engineer: type/location from "Full-time · Remote"
update public.careers_roles set employment_type = 'Full-time'
where id = 'fc2407a5-aa69-4de2-9b83-65f153b3ac4f' and coalesce(employment_type, '') = '';

update public.careers_roles set location = 'Remote'
where id = 'fc2407a5-aa69-4de2-9b83-65f153b3ac4f' and coalesce(location, '') = '';


-- -----------------------------------------------------------------------------
-- 8. projects: text shown from built-in copy, concept flags
-- -----------------------------------------------------------------------------
-- Concept disclaimer on the five demo projects; Mavryqo stays a real project.
update public.projects set is_concept = true
where slug in ('bloomwell', 'form-object', 'orbit', 'goodkind', 'field-notes') and is_concept = false;


-- -----------------------------------------------------------------------------
-- 9. global_settings: site name
-- -----------------------------------------------------------------------------
-- Site name becomes "Drawtiq"; the SEO title stays "Drawtiq — Design that moves brands forward".
update public.global_settings set site_name = 'Drawtiq'
where id = '00000000-0000-0000-0000-000000000001' and site_name is distinct from 'Drawtiq' and not exists (select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2');


-- -----------------------------------------------------------------------------
-- 10. Switch the site to CMS v2 (database-only rendering)
-- -----------------------------------------------------------------------------
insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('system', 'cms-v2', '{"version":1,"migration":"20261108000100_cms_v2_content","note":"Marker: the site renders from the database only. Hide this row to switch back."}'::jsonb, 0, true)
on conflict (page_key, section_key) do nothing;

commit;
