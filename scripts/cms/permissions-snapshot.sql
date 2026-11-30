-- Drawtiq CMS · Phase 0 · database permission snapshot (READ-ONLY)
--
-- Run in Supabase → SQL Editor. It only SELECTs from system catalogs; it does
-- not change anything. Download the result of each query as CSV and save them
-- in .cms-phase0/permissions/ (git-ignored). The same queries are re-run after
-- each migration and compared: nothing may become broader.

-- 1. Row Level Security status of every table in public and storage.
select n.nspname as schema, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname in ('public', 'storage')
order by 1, 2;

-- 2. Every policy, with its roles, command and conditions.
select schemaname, tablename, policyname, permissive, roles, cmd,
       qual as using_expression, with_check as check_expression
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 3. Table privileges granted to the API roles.
select table_schema, table_name, grantee,
       string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by 1, 2, 3
order by 2, 3;

-- 4. Permission helper functions (definitions and who may execute them).
select p.proname as function_name,
       p.prosecdef as security_definer,
       pg_get_function_identity_arguments(p.oid) as arguments,
       array_to_string(p.proacl, ', ') as execute_grants,
       pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('current_admin_role', 'is_admin', 'can_manage_content',
                    'can_manage_settings', 'can_manage_inquiries', 'can_manage_users')
order by 1;

-- 5. Storage buckets and their public flag.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;

-- 6. Admin role distribution (counts only, no personal data).
select role, status, count(*) as users
from public.admin_users
group by role, status
order by role, status;
