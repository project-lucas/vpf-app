-- VPF — Messages automatiques signés par le référent, édition par le staff,
--       urgence des réponses préparées par Jarvis
--
-- 1. Un message automatique (`is_system`) peut désormais porter un auteur :
--    le coach référent du joueur (`players.coach_id`). Les rappels du bilan,
--    de la feuille de match et la prise en compte d'une douleur s'affichent
--    donc au prénom du référent (« Lucas ») et non plus « VPF ». La colonne
--    `is_system` reste ce qui écarte ces messages des boîtes du staff : un
--    rappel n'allume personne et ne compte pas comme un échange humain.
--    Les rappels déjà envoyés sont rattachés au référent actuel du joueur.
-- 2. Édition : l'auteur modifie ses messages, et un admin peut corriger tout
--    message du staff ou automatique (jamais ceux de la famille). Modérer un
--    message d'un joueur ou d'un parent reste une suppression.
-- 3. `jarvis_drafts.urgent` : Jarvis dit si un message à répondre presse
--    (douleur, absence, question qui bloque) — l'alerte et la file le disent.
-- ---------------------------------------------------------------------------

-- 1. un message automatique peut être signé
alter table public.conversation_messages
  drop constraint if exists conversation_messages_system_sender;

update public.conversation_messages m
set sender_id = p.coach_id
from public.players p
where m.player_id = p.id
  and m.is_system
  and m.sender_id is null
  and p.coach_id is not null;

-- 2. vrai si ce compte fait partie du staff (coach ou admin) — security
--    definer : la RLS de profiles ne donne pas à un coach le rôle d'un collègue
create or replace function public.is_staff_profile(p_user uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = p_user and role in ('coach', 'admin')
  );
$$;

drop policy if exists conversation_messages_update on public.conversation_messages;
create policy conversation_messages_update on public.conversation_messages
  for update to authenticated
  using (
    (select public.can_read_channel(player_id, channel, channel_admin_id))
    and (
      sender_id = (select auth.uid())
      or (
        (select public.is_admin())
        and (is_system or (select public.is_staff_profile(sender_id)))
      )
    )
  )
  with check (
    (select public.can_read_channel(player_id, channel, channel_admin_id))
    and (
      sender_id = (select auth.uid())
      or (
        (select public.is_admin())
        and (is_system or (select public.is_staff_profile(sender_id)))
      )
    )
  );

-- 3. urgence d'un brouillon de réponse
alter table public.jarvis_drafts
  add column if not exists urgent boolean not null default false;
