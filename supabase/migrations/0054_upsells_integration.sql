-- VPF — Options de l'offre Perf (upsells) et parcours d'intégration (semaines A à E)
--
-- 1. Les options : une famille Perf peut ajouter Agency (carrière, CV),
--    Nutrition et Préparation mentale, une, deux ou les trois. Le staff les
--    coche dans le tableau de l'accueil (`setPlayerUpsells`). Comme `offer`,
--    la colonne n'est pas accordée aux clients : écriture en service_role
--    après une lecture sous RLS.
--
-- 2. Le parcours d'intégration : les cinq premières semaines d'un joueur
--    (A à E), chacune avec ses habitudes à valider. La validation se calcule
--    seule depuis ce que le joueur fait dans l'app (pointages, feuille de
--    match, bilan) ; cette table ne garde que ce que le staff décide à la
--    main : forcer « fait » / « pas fait », ou ajouter à un joueur une
--    habitude en avance sur le parcours.
--      state = 'done'   : validé à la main
--              'undone' : refusé à la main (le calcul disait fait)
--              'auto'   : habitude ajoutée hors parcours, validation calculée
--    `players.integration_start` = le lundi de la semaine A quand le staff le
--    fixe lui-même ; vide, il se déduit de la date d'arrivée.
-- ---------------------------------------------------------------------------

alter table public.players
  add column if not exists upsells text[] not null default '{}',
  add column if not exists integration_start date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'players_upsells_check') then
    alter table public.players
      add constraint players_upsells_check
      check (upsells <@ array['agency', 'nutrition', 'mental']::text[]);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'players_integration_start_check') then
    alter table public.players
      add constraint players_integration_start_check
      check (integration_start is null or extract(isodow from integration_start) = 1);
  end if;
end $$;

create table if not exists public.integration_checks (
  player_id uuid not null references public.players (id) on delete cascade,
  week smallint not null check (week between 1 and 5),
  item text not null check (item in
    ('visio', 'revision', 'routine', 'training', 'mobilite', 'prepa', 'match', 'bilan')),
  state text not null check (state in ('done', 'undone', 'auto')),
  set_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (player_id, week, item)
);

alter table public.integration_checks enable row level security;

-- lecture : le staff du joueur et les admins ; aucune écriture côté client
drop policy if exists integration_checks_select on public.integration_checks;
create policy integration_checks_select on public.integration_checks
  for select to authenticated
  using ((select public.is_admin()) or (select public.is_coach_of(player_id)));

revoke all on public.integration_checks from anon;
revoke insert, update, delete on public.integration_checks from authenticated;
