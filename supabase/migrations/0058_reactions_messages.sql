-- 0058 — Réactions aux messages : un emoji par personne et par message.
--
-- Qui voit un message peut y réagir. La règle ne se réécrit pas ici : les
-- policies interrogent conversation_messages, dont la RLS (0048) s'applique à
-- l'appelant — un fil qu'on ne lit pas ne laisse ni lire ni poser une réaction.

create table if not exists public.message_reactions (
  message_id uuid not null references public.conversation_messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('👍', '🔥', '💪', '😂', '❤️', '👏')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.message_reactions enable row level security;

drop policy if exists message_reactions_select on public.message_reactions;
create policy message_reactions_select on public.message_reactions
  for select to authenticated
  using (exists (select 1 from public.conversation_messages m where m.id = message_id));

drop policy if exists message_reactions_insert on public.message_reactions;
create policy message_reactions_insert on public.message_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.conversation_messages m where m.id = message_id)
  );

drop policy if exists message_reactions_update on public.message_reactions;
create policy message_reactions_update on public.message_reactions
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.conversation_messages m where m.id = message_id)
  );

drop policy if exists message_reactions_delete on public.message_reactions;
create policy message_reactions_delete on public.message_reactions
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.message_reactions from anon;
grant select, insert, update, delete on public.message_reactions to authenticated;
