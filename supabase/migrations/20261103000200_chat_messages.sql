-- Website chatbot transcripts, readable by the studio team in the admin.
--
-- Additive and safe to re-run. The public site can only append through
-- log_chat_turn(); nobody outside the team can read the table.

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  question text not null,
  answer text not null default '',
  created_at timestamptz not null default now(),
  constraint chat_messages_question_length check (char_length(question) between 1 and 4000),
  constraint chat_messages_answer_length check (char_length(answer) <= 8000)
);

create index if not exists chat_messages_session_idx
  on public.chat_messages (session_id, created_at);
create index if not exists chat_messages_created_idx
  on public.chat_messages (created_at desc);

alter table public.chat_messages enable row level security;

revoke all on public.chat_messages from anon, authenticated;
grant select, delete on public.chat_messages to authenticated;

drop policy if exists "Team can read chat messages" on public.chat_messages;
create policy "Team can read chat messages"
  on public.chat_messages
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can delete chat messages" on public.chat_messages;
create policy "Admins can delete chat messages"
  on public.chat_messages
  for delete
  to authenticated
  using (public.can_manage_inquiries());

-- The only write path: one question and its answer per call.
create or replace function public.log_chat_turn(
  p_session uuid,
  p_question text,
  p_answer text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_session is null or coalesce(btrim(p_question), '') = '' then
    return;
  end if;

  insert into public.chat_messages (session_id, question, answer)
  values (p_session, left(btrim(p_question), 4000), left(coalesce(p_answer, ''), 8000));
end;
$$;

revoke all on function public.log_chat_turn(uuid, text, text) from public;
grant execute on function public.log_chat_turn(uuid, text, text) to anon, authenticated;
