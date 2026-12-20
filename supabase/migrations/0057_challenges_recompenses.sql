-- VPF — Refonte joueur : challenges du mois, records du centre, récompenses
--
--  * challenges : quatre par mois (physique, technique, match, libre). Posés
--    d'avance depuis le catalogue de l'app, modifiables par le staff. Le
--    challenge de match n'a pas de saisie : il se valide tout seul depuis les
--    feuilles de match (`metric`).
--  * challenge_results : les essais du joueur, un par jour au plus. Le meilleur
--    compte, l'historique reste (ses progrès d'un mois sur l'autre).
--  * player_rewards : les récompenses RÉCUPÉRÉES (quêtes du jour, coffre de la
--    semaine). Ce n'est pas un compteur d'XP : une ligne par récompense prise,
--    l'XP reste recalculée. Écrite par le serveur seul, après vérification.
--  * vpf_records() : le record du centre par épreuve, tous joueurs confondus.
--    Prénom et initiale seulement ; aucun classement n'est exposé.
--  * Les annonces au club peuvent être publiées par tout le staff, plus
--    seulement par les admins (la messagerie globale).
-- ---------------------------------------------------------------------------

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  -- premier jour du mois
  month date not null check (extract(day from month) = 1),
  kind text not null check (kind in ('physique', 'technique', 'match', 'libre')),
  -- l'épreuve, stable d'un mois à l'autre : c'est elle qui porte le record
  slug text not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  title text not null,
  description text not null default '',
  unit text not null default '',
  -- challenge de match : la statistique lue sur les feuilles de match
  metric text check (metric in ('points', 'threes', 'twos', 'free_throws')),
  target numeric(8, 1) not null check (target > 0),
  higher_is_better boolean not null default true,
  -- au-delà, la saisie est refusée (faute de frappe, blague)
  max_value numeric(8, 1) not null default 1000 check (max_value > 0),
  xp integer not null default 150 check (xp between 0 and 1000),
  illustration text not null default 'challenges',
  video_url text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (month, kind),
  check ((kind = 'match') = (metric is not null))
);

create table if not exists public.challenge_results (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  value numeric(8, 1) not null check (value > 0),
  achieved_on date not null default public.paris_today(),
  created_at timestamptz not null default now(),
  unique (challenge_id, player_id, achieved_on)
);
create index if not exists challenge_results_player_idx
  on public.challenge_results (player_id, achieved_on desc);

create table if not exists public.player_rewards (
  player_id uuid not null references public.players (id) on delete cascade,
  kind text not null check (kind in ('quetes', 'coffre')),
  -- le jour des quêtes, ou le lundi de la semaine du coffre
  ref date not null,
  xp integer not null check (xp between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (player_id, kind, ref)
);

drop trigger if exists set_updated_at on public.challenges;
create trigger set_updated_at before update on public.challenges
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Accès
-- ---------------------------------------------------------------------------
alter table public.challenges enable row level security;
alter table public.challenge_results enable row level security;
alter table public.player_rewards enable row level security;

-- le mois suivant reste une surprise pour les joueurs
drop policy if exists challenges_select on public.challenges;
create policy challenges_select on public.challenges for select to authenticated
  using (month <= (select public.paris_today()) or (select public.is_staff()));

drop policy if exists challenges_insert on public.challenges;
create policy challenges_insert on public.challenges for insert to authenticated
  with check ((select public.is_staff()));
drop policy if exists challenges_update on public.challenges;
create policy challenges_update on public.challenges for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists challenges_delete on public.challenges;
create policy challenges_delete on public.challenges for delete to authenticated
  using ((select public.is_staff()));

drop policy if exists challenge_results_select on public.challenge_results;
create policy challenge_results_select on public.challenge_results for select to authenticated
  using (
    player_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_coach_of(player_id))
  );

-- un essai se note le jour même ou dans la semaine, pendant le mois du
-- challenge, sous le plafond ; un challenge de match ne se saisit pas
create or replace function public.can_post_challenge(p_challenge uuid, p_value numeric, p_day date)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.challenges c
    where c.id = p_challenge
      and c.metric is null
      and p_value <= c.max_value
      and date_trunc('month', p_day)::date = c.month
  )
  and p_day <= public.paris_today()
  and p_day >= public.paris_today() - 7;
$$;
revoke all on function public.can_post_challenge(uuid, numeric, date) from public, anon;
grant execute on function public.can_post_challenge(uuid, numeric, date) to authenticated;

drop policy if exists challenge_results_insert on public.challenge_results;
create policy challenge_results_insert on public.challenge_results for insert to authenticated
  with check (
    player_id = (select auth.uid())
    and public.can_post_challenge(challenge_id, value, achieved_on)
  );
drop policy if exists challenge_results_update on public.challenge_results;
create policy challenge_results_update on public.challenge_results for update to authenticated
  using (player_id = (select auth.uid()))
  with check (
    player_id = (select auth.uid())
    and public.can_post_challenge(challenge_id, value, achieved_on)
  );
-- le joueur retire un essai mal saisi ; le coach, un essai fantaisiste
drop policy if exists challenge_results_delete on public.challenge_results;
create policy challenge_results_delete on public.challenge_results for delete to authenticated
  using (
    player_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_coach_of(player_id))
  );

drop policy if exists player_rewards_select on public.player_rewards;
create policy player_rewards_select on public.player_rewards for select to authenticated
  using (
    player_id = (select auth.uid())
    or (select public.is_admin())
    or (select public.is_coach_of(player_id))
  );

revoke all on public.challenges, public.challenge_results, public.player_rewards from anon;
grant select, insert, update, delete on public.challenges to authenticated;
grant select, insert, delete on public.challenge_results to authenticated;
revoke update on public.challenge_results from authenticated;
grant update (value) on public.challenge_results to authenticated;
grant select on public.player_rewards to authenticated;
revoke insert, update, delete on public.player_rewards from authenticated;
grant select, insert, update, delete
  on public.challenges, public.challenge_results, public.player_rewards to service_role;

-- ---------------------------------------------------------------------------
-- Records du centre
-- ---------------------------------------------------------------------------
-- Une ligne par épreuve : la meilleure valeur, qui la tient, quand. Réservé aux
-- joueurs et au staff ; un joueur archivé n'y figure plus.
create or replace function public.vpf_records()
returns table (
  epreuve text,
  valeur numeric,
  prenom text,
  initiale text,
  le date,
  moi boolean
)
language sql stable security definer
set search_path = ''
as $$
  with acces as (
    select exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('player', 'coach', 'admin')
    ) as ok
  ),
  marques as (
    select 'match-points' as epreuve, m.points::numeric as valeur, true as haut, m.player_id, m.match_date as le
      from public.match_stats m
    union all
    select 'match-threes', m.threes_made, true, m.player_id, m.match_date from public.match_stats m
    union all
    select 'match-twos', m.twos_inside_made + m.twos_outside_made, true, m.player_id, m.match_date
      from public.match_stats m
    union all
    select 'match-free-throws', m.free_throws_made, true, m.player_id, m.match_date
      from public.match_stats m
    union all
    select c.slug, r.value, c.higher_is_better, r.player_id, r.achieved_on
      from public.challenge_results r
      join public.challenges c on c.id = r.challenge_id
  )
  select distinct on (x.epreuve)
    x.epreuve,
    x.valeur,
    p.first_name,
    upper(left(p.last_name, 1)),
    x.le,
    x.player_id = auth.uid()
  from marques x
  join public.players j on j.id = x.player_id and j.status = 'active'
  join public.profiles p on p.id = x.player_id
  where x.valeur > 0 and (select ok from acces)
  -- à égalité, le premier qui l'a fait garde le record
  order by x.epreuve, case when x.haut then -x.valeur else x.valeur end, x.le;
$$;
revoke all on function public.vpf_records() from public, anon;
grant execute on function public.vpf_records() to authenticated;

-- Combien de joueurs ont tenté / réussi chaque challenge du mois : un élan
-- collectif, sans dire qui.
create or replace function public.challenge_participation(p_month date)
returns table (challenge_id uuid, participants integer, reussites integer)
language sql stable security definer
set search_path = ''
as $$
  select c.id,
         count(distinct r.player_id)::integer,
         count(distinct r.player_id) filter (
           where case when c.higher_is_better then r.value >= c.target else r.value <= c.target end
         )::integer
  from public.challenges c
  left join public.challenge_results r on r.challenge_id = c.id
  where c.month = p_month
    and c.metric is null
    and c.month <= public.paris_today()
    and auth.uid() is not null
  group by c.id;
$$;
revoke all on function public.challenge_participation(date) from public, anon;
grant execute on function public.challenge_participation(date) to authenticated;

-- ---------------------------------------------------------------------------
-- Séances terminées, même retirées du programme depuis
-- ---------------------------------------------------------------------------
-- La RLS cache au joueur ses affectations retirées (0002) et les séances qui
-- ne sont plus à son programme (0013) : son radar ne saurait plus si la séance
-- d'il y a trois semaines était du tir ou du gainage. Cette fonction ne rend
-- que de quoi la classer, à lui et à son staff.
create or replace function public.seances_faites(p_player uuid)
returns table (
  fait_le timestamptz,
  weekday smallint,
  session_id uuid,
  pole public.session_pole,
  categories text[],
  duration_minutes integer
)
language sql stable security definer
set search_path = ''
as $$
  select c.updated_at, a.weekday, s.id, s.pole, s.categories, s.duration_minutes
  from public.session_completions c
  join public.session_assignments a on a.id = c.assignment_id
  join public.library_sessions s on s.id = a.session_id
  where c.player_id = p_player
    and c.status = 'done'
    and (
      p_player = auth.uid()
      or (select public.is_admin())
      or (select public.is_coach_of(p_player))
    );
$$;
revoke all on function public.seances_faites(uuid) from public, anon;
grant execute on function public.seances_faites(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Messagerie globale : tout le staff écrit au club
-- ---------------------------------------------------------------------------
drop policy if exists announcements_insert on public.announcements;
create policy announcements_insert on public.announcements for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_staff()));

-- Ce que le staff voit avant et après l'envoi : combien de joueurs actifs sont
-- visés par offre, et combien ont lu chaque message. Des nombres, pas des noms :
-- un coach ne voit que ses joueurs, mais il écrit à tout le club.
create or replace function public.annonces_portee()
returns table (offre text, joueurs integer)
language sql stable security definer
set search_path = ''
as $$
  select p.offer::text, count(*)::integer
  from public.players p
  where p.status = 'active' and (select public.is_staff())
  group by p.offer;
$$;
revoke all on function public.annonces_portee() from public, anon;
grant execute on function public.annonces_portee() to authenticated;

create or replace function public.annonces_lectures()
returns table (announcement_id uuid, lectures integer)
language sql stable security definer
set search_path = ''
as $$
  select r.announcement_id, count(*)::integer
  from public.announcement_reads r
  join public.players p on p.id = r.user_id and p.status = 'active'
  where (select public.is_staff())
  group by r.announcement_id;
$$;
revoke all on function public.annonces_lectures() from public, anon;
grant execute on function public.annonces_lectures() to authenticated;
