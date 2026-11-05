-- VPF — Feuille de match : l'équipe adverse
--
-- Le joueur indique désormais contre qui il a joué, pour situer ses stats
-- (bonne ou mauvaise équipe en face). Saisie obligatoire dans le formulaire
-- et vérifiée par l'action serveur ; la colonne reste nullable pour les
-- feuilles saisies avant cette règle. Le nom est ramené au nom officiel du
-- club quand il est reconnu dans le référentiel (src/lib/clubs-idf.ts).
-- L'insertion passe par la policy existante (match_stats_insert) : rien à
-- accorder, la table n'a pas de grant par colonne en insertion.

alter table public.match_stats
  add column if not exists opponent text;

alter table public.match_stats
  drop constraint if exists match_stats_opponent_length;

alter table public.match_stats
  add constraint match_stats_opponent_length
  check (opponent is null or char_length(opponent) between 2 and 80);
