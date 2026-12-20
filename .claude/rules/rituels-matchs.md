---
paths:
  - "src/lib/automations.ts"
  - "src/lib/player-gates.ts"
  - "src/lib/constants.ts"
  - "src/lib/levels.ts"
  - "src/lib/shooting-zones.ts"
  - "src/app/api/cron/notifications/**"
  - "src/app/actions/player.ts"
  - "src/app/?player?/layout.tsx"
  - "src/app/?player?/dashboard/**"
  - "src/components/stats/**"
  - "src/app/?player?/parametres/**"
  - "src/components/PlayerGates.tsx"
  - "src/components/ReviewGate.tsx"
  - "src/components/MatchGate.tsx"
  - "src/components/match/**"
  - "src/components/shooting/**"
  - "src/components/planning/**"
---
# Messages automatiques « VPF » et portes bloquantes (0043 — 14/10/2026)

(Repris de CLAUDE.md, 2026-11-20 ; inclut niveau adverse, carte de tirs et type d'événement `match`.)

- **Un message automatique** (`conversation_messages.is_system`) vit dans le fil Global du joueur et double le push : il existe même pour qui n'a pas activé les notifications. Depuis 0051 il est **signé par le coach référent** (`sender_id = players.coach_id`, textes à la première personne : « je te réponds », « dis-le-moi ») : le joueur lit « Lucas », le référent le retrouve parmi ses messages (vert, modifiable) ; sans référent, auteur null et « VPF ». Les rappels d'avant 0051 ont été rattachés au référent du moment. Il s'écrit **uniquement** par `postSystemMessage` (`src/lib/automations.ts`, service_role, idempotent par `notification_log`) — les clients n'ont pas `is_system` dans leur grant d'insertion. Il **compte comme non-lu pour le joueur** (pastille Messages) mais **jamais pour le staff ni les parents** : `channelHasUnread` l'ignore quand le lecteur n'est pas le joueur, `getStaffUnreadPlayerIds` / `getStaffInbox` / `getAdminInbox` le filtrent (`is_system = false`) — un rappel n'allume pas la boîte du staff et ne compte pas comme un échange humain (alerte « silence »). Les rappels sont journalisés (`actor_kind = "system"`, une ligne par passage) : ils apparaissent dans le volet Claude.
- **Deux rappels dans le cron** (`/api/cron/notifications`) : le **bilan du dimanche 18h** (bloc 2, clé `weekly_review` / `review:<lundi>`) et la **feuille de match du week-end** (bloc 7, **samedi 18h**, aux joueurs qui n'ont ni feuille ce week-end ni réponse, clé `match_weekend` / `weekend:<lundi>`). **Depuis le 05/11/2026 ce sont des PUSH SEULS** (`sendReminderPush`, `src/lib/automations.ts`, même idempotence par `notification_log`), envoyés aux joueurs attendus qui ont activé les notifications : plus aucun message dans le fil — la porte bloquante dans l'app fait le reste. Ne pas les repasser par `postSystemMessage`. `alreadySent` précharge les clés en une requête avant chaque boucle.
- **Les portes** (`src/lib/player-gates.ts`, `getPlayerGates`, rendues par `PlayerGates` qui les enchaîne) : `ReviewGate` (bilan, du dimanche 18h sur la semaine courante, puis en rattrapage de la semaine passée tant qu'il manque — **bloquant**, `Modal` sans `onClose` : pas de croix, pas d'Échap, pas de clic à côté) et `MatchGate` (feuille de match, **samedi dès 18h puis tout le dimanche**, plus souple : trois sorties en bas — « Je n'ai pas joué », « Mon match est demain », « Pas de match ce week-end » — enregistrées dans `match_weekend_answers` (0044, une ligne par semaine) ; « demain » fait revenir le pop-up le **dimanche 18h, avec le bilan**, l'un après l'autre). Une feuille saisie vaut réponse. Le premier envoi du bilan rapporte 20 XP, une feuille de match 25. `addMatchStat` compare la feuille AVANT de l'enregistrer et renvoie `exploits` (challenge de match réussi, records de VPF) : `feteMatch` (`FeuilleMatch.tsx`) en fait un seul plein écran, avec le total d'XP gagné. Jamais pour un joueur blessé / en vacances ni pour un compte de moins de 3 jours, **jamais hors saison ni pendant les vacances scolaires** (`isMatchPeriod` : `OFF_SEASON` du 15/06 au 30/09 chaque année, `SCHOOL_HOLIDAYS` zone C à compléter chaque été — le week-end se juge sur son samedi ; porte ET rappel du samedi 18h se taisent), et **rien avant `GATES_FROM_WEEK`** (`src/lib/constants.ts`, semaine du 12/10/2026) : les semaines d'avant la règle ne se rattrapent pas. Le cron et les portes partagent les mêmes règles : ajouter une condition = la mettre dans `player-gates.ts`, nulle part ailleurs.
- **Niveau adverse** (0053) : sur la feuille de match, le joueur choisit le NIVEAU de l'équipe affrontée (`match_stats.opponent_level`, D4 → D1, R3 → R1, N3 → N1 — `src/lib/levels.ts`, liste dupliquée dans le check SQL), en boutons (`LevelPicker`), **pré-rempli avec son propre niveau** (`players.level`, posé par lui dans Réglages ou par le coach dans la fiche ; `getMyPlayerLevel`), modifiable, obligatoire (`addMatchStat` le vérifie). Le niveau suit chaque match (listes joueur et coach, barres du match par match) et la carte de tirs a un bloc « Par niveau adverse » (points et minutes par match, du niveau le plus haut au plus bas). La colonne `opponent` (nom du club, 0052) n'est plus saisie : le référentiel des clubs a été abandonné.
- **Carte de tirs** (`src/lib/shooting-zones.ts`, `src/components/shooting/`) : récap de toutes les feuilles de match, Stats du joueur (onglet Tirs) et fiche › Stats. Quatre catégories (raquette = 2 pts int., 2 pts ext., 3 pts, LF), paniers convertis en points (×2, ×2, ×3, ×1) : le % est la part des POINTS (les quatre font 100 %), jamais une adresse (la feuille n'a pas les tirs ratés). Une couleur fixe par catégorie (`ZONE_COLORS` : rouge, orange, marron, sable doré), la même sur le terrain, les barres et la légende côté staff. Côté joueur (20/12/2026) : `ZONE_COLORS_JOUEUR` (rouge, bleu, navy, or) et la maquette 3D `TerrainColonnes` (voir `front-joueur.md`).
- **`match` est un type d'événement** de la semaine type (90 min par défaut, compte comme temps de travail, rappel 30 min avant comme les autres) : une information du planning, pas un déclencheur — c'est le week-end qui déclenche la feuille.
