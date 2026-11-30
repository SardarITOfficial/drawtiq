-- =============================================================================
-- Drawtiq CMS · Migration C · 20261118000100_seo_launch_content
--
-- SAFE TO RE-RUN. Deletes nothing and adds no columns. Every update applies only
-- while the field still holds the old default text, so anything you have
-- written yourself is kept.
--
--   1. Removes an unfinished note from the homepage process ("[ADD: e.g., 2–3]").
--   2. Search titles and descriptions built around what people search for.
--   3. Creates the two missing search records (Team, Design review).
--
-- Afterwards run supabase/manual/20261118000100_seo_launch_content.verify.sql.
-- =============================================================================

begin;

-- 1. Homepage "03 / How we work": the sentence stays, the unfinished note goes.
update public.homepage_sections
set content = replace(content::text, ', usually within [ADD: e.g., 2–3] business days', '')::jsonb
where section_key = 'process-section'
  and content::text like '%, usually within [ADD: e.g., 2–3] business days%';

-- Consistent brand spelling in the site-wide default title.
update public.global_settings
set seo_title = 'Drawtiq — Design that moves brands forward'
where seo_title = 'DrawTiq— Design that moves brands forward';

-- 2. Page search records (only while they still hold the old default).
create temporary table seo_pages (page_key text, old_title text, new_title text, new_description text) on commit drop;
insert into seo_pages values
  ('work', 'Selected Work', 'Branding & Design Portfolio', 'Explore Drawtiq''s portfolio of brand identity, logo, UI/UX, social media and graphic design case studies for growing businesses.'),
  ('services', 'Services', 'Branding, UI/UX, Motion & Video Design Services', 'Brand identity, UI/UX, graphic design, motion design and video editing from one creative team, so every touchpoint looks like the same brand.'),
  ('pricing', 'Pricing', 'Design Pricing: Monthly Plans & Project Rates', 'Compare Drawtiq''s monthly design plans and one-off packages for branding, websites, motion and video, with clear starting prices in USD.'),
  ('about', 'About the Studio', 'About Our Independent Design Studio', 'Drawtiq is an independent design studio in Bangladesh working with founders, small businesses and marketing teams around the world.'),
  ('insights', 'Insights', 'Design Insights on Branding, UX, Motion & Video', 'Practical articles from the Drawtiq studio on logo design, brand systems, product thinking, motion design and video editing.'),
  ('careers', 'Careers', 'Careers at a Remote-First Design Studio', 'Join Drawtiq, a remote-first design studio. See open roles in product, brand, motion and video, or send us your portfolio.'),
  ('contact', 'Contact', 'Contact Us and Start a Design Project', 'Tell Drawtiq about your brand, website, app or video project. We reply within two business days with a few honest questions and a clear next step.');

update public.page_sections p
set seo_title = s.new_title, seo_description = s.new_description
from seo_pages s
where p.page_key = s.page_key and p.section_key = 'seo' and p.seo_title = s.old_title;

-- 3. Missing records: Team and Design review.
insert into public.page_sections (page_key, section_key, content, order_index, is_visible, seo_title, seo_description)
values
  ('team', 'seo', '{}'::jsonb, 0, true, 'Meet the Design Team', 'Meet the designers behind Drawtiq: the brand, graphic and creative specialists who work directly with every client.'),
  ('design-review', 'seo', '{}'::jsonb, 0, true, 'Free Website Design Review Tool', 'Paste a link for a free website design review. Check mobile and desktop layout, colour contrast, readability and speed in about a minute.')
on conflict (page_key, section_key) do nothing;

-- Service pages (only while the title is still the old slogan or plain name).
create temporary table seo_services (slug text, old_title text, new_title text, new_description text) on commit drop;
insert into seo_services values
  ('ui-ux-design', 'Make the complex feel obvious.', 'UI/UX Design Services for Digital Products', 'Drawtiq designs websites, apps and digital products around real users, from research and user journeys to wireframes, prototypes and usability.'),
  ('graphic-design', 'Make the idea visible.', 'Graphic Design Services for Growing Brands', 'Campaign, packaging, editorial, social media and print design from Drawtiq, built as one visual system that keeps your brand consistent.'),
  ('brand-identity', 'Look like you mean it.', 'Branding & Brand Identity Design Services', 'Logo design, brand strategy, identity systems, guidelines and art direction from Drawtiq, for brands that want to look as good as they are.'),
  ('motion-design', 'Motion Design', 'Motion Design & Animation Services', 'Storyboards, animation, motion systems and Lottie files from Drawtiq that explain your product and give your brand a signature on screen.'),
  ('video-editing', 'Video Editing', 'Video Editing Services for Brands', 'Story-first video editing from Drawtiq, including colour, sound, titles and social cutdowns, that turns raw footage into films people finish.');

update public.services p
set seo_title = s.new_title, seo_description = s.new_description
from seo_services s
where p.slug = s.slug and p.seo_title = s.old_title;

commit;
