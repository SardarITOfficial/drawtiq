-- Editable background colour behind a project's image.
--
-- Additive and safe to re-run. Null keeps the built-in colour for the
-- project's visual treatment.

alter table public.projects
  add column if not exists background_color text;

do $$
begin
  alter table public.projects
    add constraint projects_background_color_hex
    check (background_color is null or background_color ~ '^#[0-9a-fA-F]{6}$');
exception
  when duplicate_object then null;
end $$;

comment on column public.projects.background_color is 'Hex colour behind the project image on the homepage, Work page and case study. Null uses the built-in colour.';
