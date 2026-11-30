-- Media uploads and editable service detail pages.
--
-- Additive and safe to re-run. Nothing on the public site changes until an
-- editor uploads an image or fills in a service's detail content.

-- ---------------------------------------------------------------------------
-- Service detail page content (number, intro, section label, feature cards,
-- closing call to action). Empty object = use the built-in copy.
-- ---------------------------------------------------------------------------

alter table public.services
  add column if not exists detail jsonb not null default '{}'::jsonb;

do $$
begin
  alter table public.services
    add constraint services_detail_object check (jsonb_typeof(detail) = 'object');
exception
  when duplicate_object then null;
end $$;

comment on column public.services.detail is 'Service detail page overrides: number, introHeadingPrefix, introHeadingEmphasis, introParagraphs, sectionLabel, pair, cta. Empty keys use the built-in copy.';

-- ---------------------------------------------------------------------------
-- Public "media" bucket for images uploaded from the admin.
-- Anyone can view (images appear on the public site); only content editors
-- (owner, admin, editor) can upload, replace, or delete.
-- SVG is not allowed: it can carry scripts.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view media" on storage.objects;
create policy "Public can view media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "Editors can upload media" on storage.objects;
create policy "Editors can upload media"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'media' and public.can_manage_content());

drop policy if exists "Editors can update media" on storage.objects;
create policy "Editors can update media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'media' and public.can_manage_content())
  with check (bucket_id = 'media' and public.can_manage_content());

drop policy if exists "Editors can delete media" on storage.objects;
create policy "Editors can delete media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'media' and public.can_manage_content());
