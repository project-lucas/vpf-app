-- VPF — Parcours d'intégration : le joueur valide ses habitudes lui-même
--
-- Sur son accueil, le joueur a la liste des tâches de sa semaine d'intégration
-- (A à E). Le bilan, la feuille de match et la visio se valident seuls ; les
-- habitudes (révision scolaire, routines basket, training, mobilité, prépa
-- physique) se valident d'un geste : une ligne ici par validation (deux
-- lignes pour « 2 sessions de révision »). Une semaine entièrement validée
-- ouvre la suivante.
--
-- Écriture en service_role après vérification (`validateIntegrationTask`) :
-- on ne valide que la semaine en cours. Le joueur lit ses propres lignes, et
-- les décisions du staff sur son parcours (`integration_checks`, 0054).
-- ---------------------------------------------------------------------------

create table if not exists public.integration_validations (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  week smallint not null check (week between 1 and 5),
  item text not null check (item in ('revision', 'routine', 'training', 'mobilite', 'prepa')),
  created_at timestamptz not null default now()
);

create index if not exists integration_validations_player_idx
  on public.integration_validations (player_id, week, item, created_at);

alter table public.integration_validations enable row level security;

drop policy if exists integration_validations_select on public.integration_validations;
create policy integration_validations_select on public.integration_validations
  for select to authenticated
  using (
    player_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_coach_of(player_id))
  );

revoke all on public.integration_validations from anon;
revoke insert, update, delete on public.integration_validations from authenticated;

-- le joueur lit aussi ce que le staff a tranché sur son parcours
drop policy if exists integration_checks_select on public.integration_checks;
create policy integration_checks_select on public.integration_checks
  for select to authenticated
  using (
    player_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_coach_of(player_id))
  );
