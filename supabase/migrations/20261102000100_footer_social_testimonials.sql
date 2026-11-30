-- Footer social profiles and client details on testimonials.
-- Safe to run more than once.

-- Testimonials: client name, role and photo (shown instead of the number badge).
alter table public.testimonials
  add column if not exists client_name text,
  add column if not exists client_role text,
  add column if not exists avatar_path text;

do $$
begin
  alter table public.testimonials
    add constraint testimonials_client_check check (
      (client_name is null or char_length(btrim(client_name)) between 1 and 120)
      and (client_role is null or char_length(client_role) <= 160)
      and (avatar_path is null or char_length(avatar_path) <= 500)
    );
exception
  when duplicate_object then null;
end $$;

-- Footer: studio social profiles (listed under Connect in the footer).
insert into public.footer_social (label, href, order_index, is_visible)
values
  ('Facebook', 'https://www.facebook.com/drawtiq/', 10, true),
  ('LinkedIn', 'https://www.linkedin.com/company/draw-tiq/', 11, true),
  ('Dribbble', 'https://dribbble.com/drawtiq', 12, true),
  ('Behance', 'https://www.behance.net/drawtiq', 13, true)
on conflict (href) do nothing;
