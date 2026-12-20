-- VPF — La visio de départ se cale toute seule
--
-- Un joueur qui termine son inscription reçoit un message dans son fil Global
-- (« propose-moi un créneau d'une heure ») ; Jarvis lit sa réponse, pose le
-- rendez-vous dans le Google Agenda de l'admin qui fait les visios et confirme
-- au joueur. Cette table tient l'état de ce rendez-vous, une ligne par joueur :
--   status = 'asked'     : message envoyé, on attend un créneau
--            'scheduled' : rendez-vous posé dans l'agenda (`starts_at`)
--            'manual'    : Jarvis a passé la main, un admin s'en occupe
-- « Faite » reste `players.kickoff_done_at` (0045), coché par un admin.
--
-- `message_*` et `version` servent de verrou : un message de la famille n'est
-- traité qu'une fois, même si le cron et l'envoi du message se croisent.
-- ---------------------------------------------------------------------------

create table if not exists public.kickoff_bookings (
  player_id uuid primary key references public.players (id) on delete cascade,
  status text not null default 'asked' check (status in ('asked', 'scheduled', 'manual')),
  asked_at timestamptz not null default now(),
  starts_at timestamptz,
  -- dernier message de la famille pris en charge
  message_id uuid,
  message_at timestamptz,
  message_done boolean not null default true,
  version integer not null default 0,
  -- relances automatiques envoyées depuis la demande (au-delà, on passe la main)
  auto_replies smallint not null default 0,
  -- échecs d'affilée (modèle ou agenda injoignable)
  failures smallint not null default 0,
  -- pourquoi Jarvis a passé la main, lu par le staff
  note text not null default '',
  updated_at timestamptz not null default now(),
  constraint kickoff_bookings_scheduled_check check (status <> 'scheduled' or starts_at is not null)
);

alter table public.kickoff_bookings enable row level security;

-- lecture : le staff du joueur et les admins ; aucune écriture côté client
drop policy if exists kickoff_bookings_select on public.kickoff_bookings;
create policy kickoff_bookings_select on public.kickoff_bookings for select to authenticated
  using ((select public.is_admin()) or (select public.is_coach_of(player_id)));

revoke all on public.kickoff_bookings from anon;
revoke insert, update, delete on public.kickoff_bookings from authenticated;
