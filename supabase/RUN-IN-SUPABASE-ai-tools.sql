-- AI chat assistant and design review: default text, so it shows in
-- Admin -> AI chat & review ready to edit, plus a footer link to the review page.
--
-- Safe to run more than once: existing rows are left untouched.

begin;

insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values
  ('global', 'chatbot', '{
    "enabled": true,
    "title": "Drawtiq assistant",
    "status": "Usually replies instantly",
    "greeting": "Hi! I''m Drawtiq''s assistant. Are you planning a new design, or a redesign of something you already have? If you have a website, share the link and I''ll check it and suggest improvements.",
    "quickReplies": ["I need a new design", "I want a redesign", "Review my website", "What services do you offer?"],
    "placeholder": "Type a message or paste your website link…",
    "knowledge": ""
  }'::jsonb, 30, true),
  ('design-review', 'hero', '{
    "eyebrow": "Free design review",
    "heading": "How does your site<br /><em>really look?</em>",
    "lead": "Paste a link. We load the page on mobile and desktop, check it for responsive, contrast and layout problems, and show you exactly where the design can improve."
  }'::jsonb, 0, true),
  ('design-review', 'tool', '{
    "inputLabel": "Website address",
    "placeholder": "yourwebsite.com",
    "button": "Check my site",
    "note": "Only the page you enter is checked. Public pages only; nothing is stored on our servers."
  }'::jsonb, 1, true),
  ('design-review', 'cta', '{
    "heading": "Want these fixed properly?",
    "paragraph": "We redesign sites that look good and work on every screen. Tell us about yours.",
    "button": { "label": "Start a project", "href": "/contact" }
  }'::jsonb, 2, true)
on conflict (page_key, section_key) do nothing;

insert into public.footer_links (label, href, order_index, is_visible)
select 'Design review', '/design-review', coalesce(max(order_index), 0) + 1, true
from public.footer_links
on conflict (href) do nothing;

commit;

-- Check: 4 page sections and the footer link.
select page_key, section_key from public.page_sections
where (page_key = 'global' and section_key = 'chatbot') or page_key = 'design-review'
union all
select 'footer_links', label from public.footer_links where href = '/design-review';
