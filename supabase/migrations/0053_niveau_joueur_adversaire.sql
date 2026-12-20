-- VPF — Niveau du joueur et niveau de l'équipe affrontée
--
-- Plus simple que le nom de l'adversaire (0052, colonne conservée mais plus
-- saisie) : le joueur choisit sur la feuille de match le NIVEAU de l'équipe
-- d'en face (D4 → D1, R3 → R1, N3 → N1), pré-rempli avec son propre niveau.
-- Coach et joueur voient alors chaque match avec le niveau en face (20 pts
-- contre une D1, ce n'est pas 20 pts contre une R1).
--
-- 1. `players.level` : le niveau où joue le joueur. Modifiable par le joueur
--    (Réglages) et par son coach (fiche) — d'où le grant de colonne, comme
--    position / club. Même liste que src/lib/levels.ts.
-- 2. `match_stats.opponent_level` : le niveau affronté, obligatoire dans le
--    formulaire et vérifié par l'action serveur ; nullable pour les feuilles
--    saisies avant la règle.

alter table public.players
  add column if not exists level text;

alter table public.players
  drop constraint if exists players_level_check;

alter table public.players
  add constraint players_level_check
  check (level is null or level in ('D4','D3','D2','D1','R3','R2','R1','N3','N2','N1'));

grant update (level) on public.players to authenticated;

alter table public.match_stats
  add column if not exists opponent_level text;

alter table public.match_stats
  drop constraint if exists match_stats_opponent_level_check;

alter table public.match_stats
  add constraint match_stats_opponent_level_check
  check (
    opponent_level is null
    or opponent_level in ('D4','D3','D2','D1','R3','R2','R1','N3','N2','N1')
  );
