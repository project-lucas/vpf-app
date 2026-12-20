---
paths:
  - "src/app/actions/jarvis.ts"
  - "src/app/actions/home.ts"
  - "src/lib/jarvis-model.ts"
  - "src/lib/jarvis-context.ts"
  - "src/lib/staff-overview.ts"
  - "src/components/coach/Jarvis*.tsx"
  - "src/components/coach/StaffHome.tsx"
  - "src/components/coach/HomeCells.tsx"
  - "src/components/coach/ScoringChart.tsx"
  - "src/components/coach/WeekDaysCard.tsx"
  - "src/components/coach/WeekEventForm.tsx"
  - "src/app/?coach?/coach/joueurs/**"
  - "src/middleware.ts"
  - "public/jarvis/**"
---
# Jarvis et le tableau enrichi (0045 — 14/10/2026)

(Repris de CLAUDE.md, 2026-11-20.)

- **Jarvis** = le nom de l'assistant côté staff (plus « Claude » dans l'UI). Le volet de l'accueil porte le mot du matin, puis **« Parler à Jarvis »** (`JarvisChat` → `askJarvis`, `src/app/actions/jarvis.ts`, `claude-opus-5-5` avec le tool runner) : il reçoit l'état du groupe et des outils de lecture (`get_player_details`, `search_sessions`) et d'action (`assign_session`, `add_planned_event`, `send_message`, `set_week_focus`, `add_private_note`, `set_availability`). **Chaque outil appelle l'action serveur existante** : mêmes contrôles, même RLS (c'est l'utilisateur connecté qui agit), même journal. Ajouter un pouvoir à Jarvis = un outil qui appelle une action existante, jamais une écriture directe. `maxDuration = 60` sur la page d'accueil pour lui laisser le temps. Historique de conversation côté client seulement.
- **Tableau** : offre en lettre (P noir, F bleu, `OfferMark`), **Visio départ** (case cochée par un admin, `setKickoffDone`, colonnes `players.kickoff_done_at/by`, 0045), **Tendance** (courbe des 6 dernières semaines + flèche, `disciplineTrend`), **Scoring** (points du dernier match, flèche contre la moyenne des 3 précédents, bulle d'historique au clic, rien sans feuille), **Appeler** (WhatsApp du joueur, puis d'un parent), et à droite **les semaines passées** (pointages + point = bilan rendu ; 8 semaines, 3 ou 6 mois via `?semaines=`, boutons de défilement, colonne Joueur figée). Plus de prénom du coach référent sur les lignes.
- **« À savoir »** (icône feuille entre Joueur et Offre, 07/12/2026 ; `PlayerNoteButton`, `src/lib/player-notes.ts`) : les notes privées de la fiche (`coach_notes`) ouvertes depuis le tableau et les cartes du téléphone — grise = rien, orange = une note. Pas de table à part. Chargées à côté des `HomeRow`, pas dedans (elles nourriraient le brief du matin). 10 000 signes, refus au-delà, jamais de coupe silencieuse.
- **Joueurs** (`PlayersList`) : une seule liste triée par urgence (message, douleur ≥ 5, blessé, discipline faible, puis dernier échange, puis A → Z), les **prioritaires** sous leur propre sur-titre puis « Les autres ». Plus de vues Messages / Discipline / Santé / Semaine (15/10/2026) : les signaux en mots les portent (« Discipline 0 % », « Semaine 2/6 », « Douleur 6/10 »), offre en lettre P/F. À la place, des **filtres par groupe** (Tous, Groupe A…, seulement les groupes qui ont des joueurs). « Inviter un joueur » (admin) est **en tête**, au-dessus de la liste, et le panneau ne montre plus les invitations utilisées. **Sur ordinateur** (`useIsDesktop`, ≥ 1024 px), deux colonnes : la ligne sélectionne, l'aperçu à droite (`PlayerPreview`) montre les signaux, l'objectif, les raccourcis vers la fiche et `JarvisPlayerBox`. « Mes joueurs » (pastille) = `getMyPlayerIds` (référés + groupes dont je suis staff).
- **Semaine sur l'onglet Messages de la fiche** (`WeekDaysCard` avec `playerId`) : la carte planifie sur place — « + Ajouter » (un ou plusieurs jours), crayon (type, heure, durée, jour), corbeille — via `WeekEventForm`, qui appelle `addPlannedEvent` / `updatePlannedEvent` / `deletePlannedEvent` comme l'éditeur complet de l'onglet Semaine. **Seuls les créneaux du planning y figurent** (ce que le joueur valide) : les séances du programme n'apparaissent ni dans cette carte ni dans le Planning du joueur — elles vivent dans Programme (`/seances` côté joueur, onglet Programme côté fiche). Une activité perso garde son type à la modification.
- **Jarvis par joueur** : `askJarvis(groupId, history, focusPlayerId)` ; sur la fiche, « Demander à Jarvis » ouvre un volet (`JarvisPlayerButton`). Avatar = mascotte VPF originale (casque bleu marine, lignes orange de ballon, yeux bleu glacier), images détourées et fixes dans `public/jarvis/` via `JarvisAvatar` : `pose` = `default` (de face, dans un rond crème, partout où il parle), `happy` (souriant de trois quarts, bouton « Jarvis · ce matin » de l'accueil en mini-carte blanche), `happy-left` (le même tourné vers l'intérieur de l'écran, bouton flottant blanc en bas à droite) ; `bare` = sans le rond. Plus de vidéo (le rendu grésillait). `jarvis/` est exclu du middleware (sinon le staff serait redirigé vers `/coach`). Pas de design Marvel / Iron Man.
