---
paths:
  - "src/lib/jarvis-*.ts"
  - "src/lib/dropout.ts"
  - "src/lib/program-proposals.ts"
  - "src/lib/player-memory.ts"
  - "src/lib/weekend-debrief.ts"
  - "src/lib/pain-context.ts"
  - "src/lib/message-closure.ts"
  - "src/lib/conversations.ts"
  - "src/lib/automations.ts"
  - "src/lib/constants.ts"
  - "src/app/actions/jarvis-queue.ts"
  - "src/app/api/cron/**"
  - "src/app/?coach?/coach/aujourdhui/**"
  - "src/components/coach/PlayerMemoryCard.tsx"
  - "src/components/coach/PlayerSearch.tsx"
  - "src/components/messages/ConversationPanel.tsx"
  - "src/components/messages/MessageThread.tsx"
---
# Jarvis prépare, le staff valide : file « Aujourd'hui » et service tenu

(Repris de CLAUDE.md, 2026-11-20.)

## Jarvis prépare, le staff valide : la file « Aujourd'hui » (0046 — 15/10/2026)

Pour tenir des centaines de joueurs, Jarvis **prépare le travail** et le staff le valide en série. Rien ne part vers un joueur ou un parent sans un clic.

- **Le passage** (`src/lib/jarvis-work.ts`, `runJarvisWork`) : route `GET /api/cron/jarvis` (secret `CRON_SECRET`, pg_cron toutes les 10 min — `npm run setup:cron:jarvis`). Quatre chantiers dans l'ordre : réponses aux bilans reçus sans réponse → visio pour les joueurs en décrochage (scan à 6h de Paris, ou `?decrochage=1`) → fiches mémoire de plus de 7 jours → rapports du mois en cours aux parents (préparés à partir du 27, envoyés par le staff **le 28** — `REPORT_DAY`, même jour pour tous, quelques jours avant le mois suivant ; `?rapports=1` pour forcer). L'accueil porte un compte à rebours « J-n » (`ReportCountdown`) qui ouvre `/coach/aujourdhui?section=rapports`. Par lots (plusieurs joueurs par appel, 5 appels en parallèle), arrêt avant la limite de 60 s : le passage suivant reprend. Idempotent par `(kind, player_id, period)` ; un lot en échec est marqué `error`, jamais retenté en boucle. Appel au modèle : `askJarvisStructured` (`jarvis-model.ts`, même réglage que le brief : sortie Zod, repli serveur).
- **Tables (0046)** : `jarvis_drafts` (`review_reply` | `visio` | `parent_report`, statut `pending/sent/dismissed/error`) et `player_memories` (cinq rubriques : situation, works, blocks, promised, watch). Écrites en service_role, lues sous RLS (`is_admin` ou `is_coach_of`) — jamais par le joueur ni les parents.
- **La file** (`/coach/aujourdhui`, `TodayQueue` + `QueueCards`) : messages en attente, bilans à valider, décrochage (visio), programmes à compléter, rapports aux parents, avec le temps estimé (`TASK_MINUTES`). Valider passe **par l'action existante** (`setReviewReply`, `sendConversationMessage`, `assignSession`, `removeAssignment`) via `src/app/actions/jarvis-queue.ts` : mêmes contrôles, même journal. Admin : tout le club (ou `?vue=moi`), la part de chaque coach, « Préparer maintenant ». Entrée : l'onglet **« Jarvis »** (icône étincelle), premier de la navigation staff, à gauche d'Accueil — qui reste la page d'arrivée. L'URL reste `/coach/aujourdhui`.
- **Décrochage** (`src/lib/dropout.ts`, `detectDropout`) : des PENTES, pas des seuils — discipline qui baisse 3 semaines de suite (≥ 20 pts), énergie qui glisse (−2), bilans qui raccourcissent ou 2 manqués sur 3, aucun échange depuis 14 j. Deux signaux = décrochage en cours → alerte `dropout` (« Décrochage : visio conseillée ») dans `buildPlayerAlerts`, `HomeRow.dropout`. Sans brouillon, la file propose un message type ; une décision (envoyée / passée) vaut pour la semaine.
- **Programmes** (`src/lib/program-proposals.ts`) : « Ajouter » seulement si le pôle (technique / physique) est vide ; une douleur = UNE ligne « Remplacer » (séances qui chargent la zone en pause + routine de soin), jamais l'ancien et le nouveau ensemble. `applyProgramChoices` revérifie tout au clic (pôle toujours vide, séance pas déjà là) et compte les « déjà en place ». Tirées de `suggestSessions`, jours par défaut `DEFAULT_DAYS`, rien de stocké.
- **Fiche mémoire** : en tête de la fiche joueur (`PlayerMemoryCard`), lue par le brief du matin, les réponses aux bilans, les rapports et `get_player_details` de Jarvis.

## Le service tenu : réponses préparées, debrief, garde-fous (0049 — 15/10/2026)

(La puce « Mot de passe oublié » de cette section est dans `roles-acces.md`.)

- **« À répondre » = personne du staff n'a répondu ET la famille attend quelque chose** (l'alerte s'appelle « À répondre », plus « Message en attente »). Un fil attend si son dernier message humain vient de la famille (joueur, parent — `familySenderIds`). La réponse d'un collègue l'éteint pour tout le staff. Depuis le 26/10/2026, **une conversation close n'attend pas** : `awaitingDecisions` (`conversations.ts`) tranche dans l'ordre — un brouillon `message_reply` `dismissed` (« Pas besoin de répondre » du staff, ou Jarvis) ferme le fil ; un brouillon `pending` le tient ouvert (`urgent` si Jarvis l'a jugé tel) ; sans décision, un message qui clôt l'échange (« ok », « merci », « oui », « à demain », un pouce — `src/lib/message-closure.ts`, `isClosingMessage`) n'attend personne. Le coach demande « dispo demain 18 h ? », le joueur répond « oui » : rien ne s'allume. `InboxThread.awaiting` / `urgent` portent cette règle (alertes de l'accueil, file Jarvis, garde-fou 24 h) ; `hasUnread` = attend ET pas encore lu par moi (pastilles). `getStaffUnreadPlayerIds(…, { staff: true })` pour le staff ; le parent garde l'ancien calcul.
- **Jarvis prépare aussi** (`src/lib/jarvis-replies.ts`) : pour chaque dernier message de la famille (`getAwaitingThreads(…, { forJarvis: true })` : il voit TOUT, même les « ok », et juge avec le fil), il décide `needsReply` — faux = brouillon `dismissed` (reason = pourquoi, ligne de journal `actor_kind = "claude"` « a jugé que le message de Théo n'attendait pas de réponse ») ; vrai = réponse `pending` (`message_reply`, `period` = id du message, `channel` = le fil, 30 jours max) avec `urgent` (douleur, absence imminente, parent inquiet, question qui bloque) → push immédiat au titulaire du fil (`notifyUrgent`, `notification_log` `urgent_reply`), badge « Urgent » et tête de file, alerte « À répondre · urgent ». Et un retour sur chaque feuille de match des 4 derniers jours (`match_reply`, `period` = id de la feuille). Mécanique commune dans `jarvis-runner.ts`.
- **Debrief du lundi** (`src/lib/weekend-debrief.ts`, table `weekend_debriefs`) : un par groupe, écrit le lundi entre 7h et 13h (`?debrief=1` pour forcer), push au staff du groupe, affiché en tête de l'onglet Jarvis jusqu'au mercredi (`?section=debrief`).
- **Douleur d'abord** (`src/lib/pain-context.ts`) : `getPainContext` (dernier check-in douleur, gênes / blessures des bilans, zones) et `PAIN_RULE` entrent dans TOUS les prompts de Jarvis. Douleur ≥ 6 au check-in ou blessure au bilan : message « VPF » immédiat au joueur (`acknowledgePain`, une fois par jour) + push au référent.
- **File Jarvis** : sections Debrief, Messages (derniers échanges + brouillon), Matchs, Bilans, Décrochage, Programmes, Rapports. « Tout valider » (`approveDraftsInBulk`) envoie les brouillons tels quels par les mêmes actions qu'à l'unité.
- **Cron** (`/api/cron/notifications`) : 20h, ce qui était prévu aujourd'hui et n'est pas pointé (push, fusionné avec le rappel hygiène) ; garde-fou 8h-21h : 24 h sans réponse → titulaire du fil, 48 h → admins (une fois par message, `notification_log` `sla_24` / `sla_48`).
- **Messagerie staff** : prop `staff` de `ConversationPanel` / `MessageThread` → réponses rapides (`STAFF_QUICK_REPLIES`, bouton éclair) et « Vu par… » sous mon dernier message (`getChannelSeen`). Rien ne change côté joueur ni parent.
- **Accueil** : loupe (`PlayerSearch`) à côté du titre, tous les joueurs de l'accueil, Entrée ouvre le premier.
