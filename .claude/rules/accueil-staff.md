---
paths:
  - "src/lib/alerts.ts"
  - "src/lib/staff-overview.ts"
  - "src/lib/briefing.ts"
  - "src/lib/briefs.ts"
  - "src/lib/morning-brief.ts"
  - "src/lib/groups.ts"
  - "src/lib/journal.ts"
  - "src/app/actions/groups.ts"
  - "src/app/actions/home.ts"
  - "src/app/api/cron/brief/**"
  - "src/app/?coach?/coach/page.tsx"
  - "src/app/?coach?/coach/layout.tsx"
  - "src/app/?coach?/coach/admin/**"
  - "src/components/coach/StaffHome.tsx"
  - "src/components/coach/StaffMain.tsx"
  - "src/components/coach/StaffSidebar.tsx"
  - "src/components/coach/HomeCells.tsx"
  - "src/components/coach/IntegrationBoard.tsx"
  - "src/lib/integration.ts"
  - "src/lib/integration-data.ts"
  - "src/components/coach/PlayerGroupSelect.tsx"
---
# Accueil staff : moteur d'alertes, groupes, brief du jour, Claude du matin, journal

(Repris de CLAUDE.md, 2026-11-20.)

## « À savoir » : le moteur d'alertes de l'accueil staff

Depuis le 14/10/2026 le bloc « À savoir » n'existe plus en tant que tel : ses lignes **sont** le brief du jour, par groupe (cf. « Groupes, brief du jour, journal »). Tout ce qui suit sur le moteur reste vrai. Le moteur vit dans `src/lib/alerts.ts` (`buildPlayerAlerts`, `rankAlertRows`, `getSessionCoverage`) — la page affiche, elle ne décide pas. **Une ligne par joueur qui cumule ses alertes** en puces teintées **et cliquables** (chaque puce ouvre la fiche sur l'onglet de l'alerte — `alert.tab` — et, pour un message, sur le fil qui attend via `?canal=` ; exception assumée à « une pilule par ligne » : c'est le nombre de puces qui dit l'urgence) ; un joueur pour qui tout va bien n'apparaît pas, la carte dit alors une phrase calme. Deux niveaux : `danger` (« À répondre » — un message de la famille qui attend vraiment, cf. « Le service tenu » —, douleur ≥ 5 sur un check-in de 7 j, séances sans jour donc invisibles côté joueur) et `warning` (planning vide, aucune séance technique / physique affectée, discipline < 60 %, silence ≥ 30 j ou aucun échange pour un compte de plus de 30 j, bilan de la semaine passée manquant pour un compte de plus de 7 j). Un joueur blessé / en vacances ne remonte que messages et douleur. Tri : critiques d'abord, puis le plus de puces, puis A → Z ; le nom ouvre la fiche, chaque puce son onglet. Pas de `Row` ici (un `<a>` ne s'imbrique pas dans un `<a>`).

**Périmètre** : c'est le seul bloc de l'accueil qui couvre **tout le club pour un admin** (perf et formation), le prénom du coach référent accompagnant les joueurs d'un collègue ; le tableau d'affichage et les panneaux de la `DisclosureBar` restent filtrés sur `coach_id`. Ajouter une alerte = ajouter un cas dans `buildPlayerAlerts`, jamais une liste à part dans la page.

(La puce sur `getStaffUnreadPlayerIds`, un seul balayage borné, est dans `pastilles-boite-staff.md`.)

## Groupes, brief du jour, journal (0040 — 14/10/2026)

Le service travaille **par groupe** : un groupe (A, B, C…) = un **staff à plusieurs** sur un ensemble de joueurs. Tables `groups`, `group_staff`, colonne `players.group_id` (trigger : un joueur sans groupe rejoint le premier groupe par `position`, donc le A). Le **coach référent** (`coach_id`) reste : c'est le responsable du joueur dans son groupe (fils privés, notifications, « mes joueurs »). Conséquence structurante : **`is_coach_of` inclut désormais le staff du groupe** — toutes les policies existantes en héritent, un coach technique placé dans un groupe voit et suit ses joueurs. Les deux admins sont le staff du groupe A ; `group_id` n'est pas accordé aux clients (comme `coach_id`), l'affectation passe par `setPlayerGroup` (admin, service_role). La gestion vit dans **l'onglet Admin, refait le 15/10/2026 sans défilement de page** : en tête une barre d'outils (`AdminTools` : Jarvis du matin, Nouveau coach, Nouveau joueur, chacun dans un volet latéral — les annonces ont leur page, « Message à tous », ouverte à tout le staff), dessous le tableau des groupes (`GroupBoard`) — une colonne par groupe (nom modifiable ; le staff, un nom par ligne — coachs référents hors staff marqués « Référent » — avec un menu ⋯ : déplacer vers un autre groupe (`moveStaffToGroup`), ajouter / retirer du staff, supprimer le compte en trois clics (`deleteCoach`, admins compris sauf soi-même : ses joueurs passent à l'admin qui supprime, ses fils privés avec les joueurs sont effacés par cascade — l'écran le dit) ; « Modifier » pour composer le staff d'un coup ; puis les joueurs qui défilent dans la colonne), et une dernière colonne qui crée le groupe suivant (« Groupe B »…). Un joueur qui part se **retire en trois clics** (icône → « Retirer du club ? » → « Confirmer le départ », retombe seul après 6 s) : c'est `archivePlayer` (plus de connexion, historique gardé, réactivable depuis la fiche coach) ; le déplacement d'un joueur dans la **Fiche** (`PlayerGroupSelect`, admin seulement). `src/lib/groups.ts` est la seule source (`getGroupsWithStaff`, prénoms du staff via service_role).

**L'accueil est une vue tableau, un groupe à la fois** (`coach/page.tsx` rassemble, `StaffHome` affiche, `src/lib/staff-overview.ts` calcule — `getHomeRows` = une `HomeRow` sérialisable par joueur : offre, dispo, discipline, semaine fait/prévu, état du bilan, dernier échange et non-lu, programme par pôle, douleur, alertes, message à trous). Tête : nom du groupe, pilules de groupe, une ligne de chiffres blanche (pas le tableau d'affichage navy), filtres **À traiter / Tous** et **Perf / Formation** (chaque groupe mêle les deux offres : la colonne Offre les distingue). Tableau sur ordinateur (`md+`), liste de cartes sur téléphone. Tri : urgences, puis le plus d'alertes, puis A → Z. **L'action à droite suit la première alerte** (`primaryAction`) : Répondre (fil qui attend), Lire le bilan, Prendre des nouvelles (douleur), Programme, Planning, Écrire. Le bouton **« Recommandations »** en tête ouvre le **volet Claude par-dessus le tableau** : le mot du matin (`staff_briefs`, 0042) et ses recommandations avec le message prêt à envoyer (`RecoCard` → `sendConversationMessage`, fil Global, « lu aussi par les parents ») ; sans brief (clé absente, pas encore 7h), le volet montre les messages à trous de la couche 1 (`src/lib/briefing.ts`) et « Ouvrir le fil » pour un message en attente ; puis le journal du jour. `buildPlayerAlerts` porte `review-reply` (bilan reçu sans réponse, `danger`) et un `ref` par alerte. Périmètre : les joueurs que la RLS me rend (mes groupes + mes référés), tout le club pour un admin, ses groupes en tête. **« Je prends » a été abandonné** (la table `task_claims` reste, inutilisée) ; « À savoir » et la `Card` « messages en attente » n'existent plus.

**Gabarit staff en deux versions** (`coach/layout.tsx`) : sur ordinateur (`lg+`) une **barre latérale** (`StaffSidebar` : onglets, Message à tous, Challenges, Relais messages / Réglages, bloc utilisateur, pastille Joueurs rafraîchie) et un contenu large (1280 px) ; sur téléphone la barre du bas et le `StaffMenu` comme avant. Les pages existantes s'étirent dans la colonne large sans redesign.

**Le passage de Claude du matin** (`src/lib/morning-brief.ts`, modèle `claude-opus-5-5`, sortie structurée Zod, repli serveur `fallbacks: "default"`) : à 7h de Paris, la route `GET /api/cron/brief` (secret `CRON_SECRET`, appelée par pg_cron à 5h et 6h UTC — `npm run setup:cron:brief` — ne travaille qu'à 7h et jamais deux fois ; `?force=1` pour relancer) lit les `HomeRow` de chaque groupe et le journal des 36 h, et écrit un `staff_briefs` (résumé + recommandations `{playerId,title,why,message,action,priority}`). **Claude propose, le staff envoie** : rien ne part vers un joueur depuis ce code. Admin › « Claude du matin » (`MorningBriefPanel`, action `runMorningBrief`) dit si `ANTHROPIC_API_KEY` est posée et écrit un brief à la demande. Sans clé, tout reste muet et l'accueil garde la couche 1.

**Le journal** (`staff_journal`, `src/lib/journal.ts`) dit « qui a fait quoi » : `logStaffAction` est appelé par les actions qui comptent (prise en charge, réponse à un bilan, message du staff, séance affectée, dispo, offre, groupes). Écrit en service_role, lu sous RLS. `actor_kind` = `staff` | `claude` | `system` : le passage automatique du matin (couche 2, à venir — appel API Claude à 7h depuis le cron) écrira au même niveau que les humains. Ajouter un geste au journal = une ligne `logStaffAction` dans l'action, `summary` sans sujet (« a répondu au bilan de Théo »).

## Second tableau : le parcours d'intégration, semaines A à E (0054, 0056 — 07/12/2026)

Le bouton **Suivi / Intégration** en tête de l'accueil, à côté de la loupe (`ViewSwitch`), change de tableau (`?vue=integration`, `IntegrationBoard`) et les chiffres du haut avec lui. Un joueur par ligne : ses cinq étapes en ronds reliés (`Track`), puis les pastilles de **la semaine en cours seulement** (`WeekDetail`) ; un clic sur un rond montre une autre semaine. Tout tient en largeur : ne pas y remettre une colonne par semaine. Le parcours (qui fait quoi, quelle semaine) vit dans `src/lib/integration.ts` (`INTEGRATION_WEEKS`), la lecture dans `src/lib/integration-data.ts` (`getIntegrationRows`, servie au staff comme au joueur).

- **Il faut tout valider pour passer à la semaine suivante** : une étape validée ouvre la suivante le lundi d'après (`upcoming`), une étape incomplète reste `current` aussi longtemps qu'il le faut (`weeksOn` > 1 = elle déborde, pastilles rouges), les suivantes sont `locked`. Les semaines ne suivent donc plus le calendrier.
- **Se valident seuls** : visio = case « Visio départ » ; feuille de match = `match_stats` d'une semaine de l'étape, ou réponse « pas de match », ou semaine sans championnat ; bilan = `weekly_reviews` d'une semaine de l'étape.
- **Validés par le joueur** sur son accueil (`IntegrationCard` en tête de `/planning`, action `validateIntegrationTask`, table `integration_validations` : une ligne par session, annulable) : révision (×2), routines basket (×2), training, mobilité, prépa. Un pointage « fait » du même type dans son planning, ou une séance validée du pôle correspondant, compte aussi.
- **Le staff tranche à la main** d'un clic sur une pastille (`setIntegrationCheck`, table `integration_checks` : `done` / `undone`, petit point sur la pastille) ; le « + » d'une semaine ajoute à ce joueur une habitude en avance (`state = auto`). La visio passe par `setKickoffDone` (admin).
- **Cocher la visio de départ lance la semaine A**, la semaine même (lundi de la semaine de `kickoff_done_at`) ; `players.integration_start` l'emporte si le staff fixe la date (cellule Départ, `setIntegrationStart`). Sans visio cochée ni date fixée, pas de parcours (« En attente de la visio »). La carte du joueur disparaît une fois la semaine E validée, et pendant une absence (blessé, vacances).
