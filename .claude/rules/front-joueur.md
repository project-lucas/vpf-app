---
paths:
  - "src/app/?player?/**"
  - "src/app/globals.css"
  - "src/app/layout.tsx"
  - "src/components/editorial/**"
  - "src/components/jeu/**"
  - "src/components/challenges/**"
  - "src/components/stats/**"
  - "src/lib/jeu/**"
  - "src/lib/gamification.ts"
  - "src/app/actions/jeu.ts"
  - "public/jeu/**"
  - "assets-sources/flow/**"
  - "scripts/icones-jeu.mjs"
  - "scripts/ballons-animes.mjs"
  - "src/components/NoPinchZoom.tsx"
  - "src/components/SessionSheet.tsx"
  - "src/components/YouTubeEmbed.tsx"
  - "src/components/sessions/**"
  - "src/components/library/**"
---
# Front joueur : charte, boucle de jeu, illustrations, zoom, vidéos YouTube

(Repris de CLAUDE.md § « Conventions transverses », 2026-11-20. Les conventions valables partout — heure de Paris, gamification dérivée, pas de `router.refresh()` — restent dans CLAUDE.md.)

## La charte (refonte du 20/12/2026, dans l'esprit du site vpf-basket, en clair)

- **Une couleur = un rôle** : fond blanc cassé (`paper`), navy (`ink`) pour le texte et la structure, **rouge = action** (jeton `orange`, nom hérité), **or = récompense** (`warm`, `or-encre` pour l'écrire sur du blanc). Pas de rouge décoratif, pas d'or sur ce qui n'est pas gagné.
- Tout est scopé sous `.ed` (globals.css) : `ed-carte` (blanche, contour et tranche), `ed-nuit` (navy, l'élément fort de l'écran — un seul), `ed-btn` + `ed-btn-rouge|or|clair` (boutons à tranche épaisse), `ed-display|value|overline|meta`, `ed-field`. « Retro Varsity » (crème, rouge brique) n'existe plus ; le côté staff garde sa propre charte (`ui-staff.md`).
- **Pas de carré derrière une illustration**, pas d'empilement de blocs pleine largeur : le fond porte le contenu, une carte se justifie. Textes ≥ 13 px, cibles ≥ 44 px, champs à 16 px (sinon iOS zoome), erreurs en `text-danger` + `role="alert"`.

## Les écrans

Barre du bas (`NavJoueur`) : **Ma carte** · **Programme** (`/seances`) · **Planning** (au centre) · **Stats** (`/dashboard`) · **Messages**. Les cinq dessins restent en pleine couleur ; l'onglet touché s'élargit et dépasse de la barre dès le toucher (`onNavigate`), et **lui seul écrit son nom** (demande de Lucas, 20/12/2026). Barre du haut (`BarreHaut`) : burger en haut à gauche, sauf sur Planning où il devient l'icône flottante « Menu » en bas à droite, seule icône de cet écran. **Le menu** (`MenuJoueur`, ouvert par `useMenu`, posé par `MenuProvider` dans le layout) est une petite page qui se déplie par-dessus l'écran : une **liste verticale**, un dessin et un nom par ligne, du plus urgent au moins urgent, **sans sous-texte**, un badge seulement quand quelque chose attend (demande de Lucas, 20/12/2026). « Challenges » y ouvre la fenêtre des challenges, pas une page. Sur Planning : Match, Bilan, Challenges, Club, Profil ; ailleurs, les trois derniers (règles, réglages et déconnexion sont dans le profil). La semaine type est le bouton à gauche du calendrier, en haut de Planning ; les quêtes s'ouvrent depuis Ma carte (`/planning#quetes`) ; la réponse du coach se lit en tête du bilan. Le panneau s'ouvre à côté du burger, jamais dessus, et retoucher le burger le referme. Le focus de la semaine est un bloc de Planning, absent s'il n'y en a pas. Puis niveau et XP, ballon de la série. `/hygiene`, `/habitudes`, `/basket` et `/physique` ne sont plus que des redirections (liens des anciens push).

- **Un écran, pas une page qui défile** (demande de Lucas, 20/12/2026) : Ma carte, Planning et Stats tiennent sur un iPhone (390 × 844). Sur Ma carte et Planning, le reste s'ouvre par les **icônes flottantes** au-dessus de la barre (`IconesFlottantes`, cinq au plus, pastille rouge = à faire, or = à prendre), chacune dans une `Modal`. `useFenetre` garde une seule fenêtre ouverte, que l'ancre d'un lien ouvre aussi (`#ma-journee`, `#quetes`, `#trophees`). Ajouter un bloc = une icône ou une fenêtre, jamais une section de plus dessous. Programme garde son défilement.
- **Stats** (`StatsView`) n'a **pas d'icônes flottantes** (demande de Lucas, 20/12/2026 : cinq icônes en bas le perturbaient) : quatre vues en haut, Matchs (moyennes, courbe, match choisi), Tirs, **Challenges** (le mois en cours, puis l'historique mois par mois, `Palmares` ; remplace « Travail » depuis le 20/12/2026, `?vue=travail` y renvoie), Trophées, et un seul bouton en haut à droite, propre à la vue (+ Match, Ce mois-ci, Records VPF). Les objectifs du coach sont une icône de Ma carte (`Objectifs`), « Mon année » une ligne du profil. La courbe match après match reste l'élément fort, il y tient. Liens : `/dashboard?vue=…`, `#trophees`.
- **Carte de tirs du joueur** : `TerrainColonnes` (maquette 3D en SVG, une colonne par catégorie, choisie par Lucas le 20/12/2026 sur `maquettes/carte-tirs-3d.html`), couleurs de la charte `ZONE_COLORS_JOUEUR` (rouge raquette, bleu 2 pts ext., navy 3 pts, or LF). Le staff garde `ShootingCourt` à plat et `ZONE_COLORS`.
- **Ma carte** remplace l'onglet Hygiène : carte compacte (la toucher l'ouvre en grand), radar des niveaux, « Ma journée » (hygiène, offre formation), moyennes, vidéos, défis, règles.
- **Mon profil** (`/parametres`, `ProfilView`) : photo, nom, puis deux groupes de lignes (Moi, Réglages ; trophées, challenges et records ne sont que dans Stats), **sans illustration** (demande de Lucas, 20/12/2026). Une ligne = un nom, une valeur, un chevron ; le détail s'ouvre dans une `Modal` ou sur son écran. Ne pas y remettre de listes. Dans le menu, sa ligne porte la photo du joueur ou ses initiales.
- Un bandeau d'invite (notifications, installation) se place avec `usePlaceBandeau` : au-dessus des icônes, jamais dans Messages.
- La coque (`(player)/layout.tsx`) calcule `getEtatJeu` une fois par requête et le donne à `JeuProvider` ; les pages relisent le même résultat (`cache`).

## La boucle de jeu (`src/lib/jeu/`)

Tout est **dérivé**, sauf une ligne par récompense prise (`player_rewards` : quêtes du jour, coffre de la semaine), parce que le coffre est tiré au sort ; les essais de challenge sont dans `challenge_results` (migration 0057).

- `etat.ts` est le **seul** calcul de l'état (XP, niveau, série, radar, quêtes, coffre, challenges) ; `getActes` lit tout en une fois. Un nouveau barème = `XP_VALUES` (`gamification.ts`) + `RulesCard`.
- **Six domaines, pas un de plus** (`axes.ts`) : Physique, Technique, Mental, Hygiène, Prévention, Scolaire, chacun avec ses sous-domaines.
- **Le radar montre des niveaux** (`niveaux.ts`, demande de Lucas, 20/12/2026) : chaque XP gagnée va dans **un** domaine et un seul, la somme des six fait l'XP du joueur, un niveau ne redescend jamais. Niveau 2 à 50 XP, puis 25 de plus à chaque fois (sous-domaines : 20, puis 10). Une nouvelle source d'XP se range aussi dans `calculerNiveaux`. Un domaine qui monte se fête (`Jeu.tsx`, dernier état vu dans `vpf-domaines-<id>`).
- **La note de la carte** (`radar.ts`) mesure, elle, le travail des six dernières semaines et peut descendre ; elle sert aussi à la fiche staff.
- **Série** (`serie.ts`) : sept ballons à J0, 1, 3, 7, 14, 30, 100. Un jour sans rien de prévu ne la casse pas.
- **Trois quêtes du jour** (`quetes.ts`), toujours faisables aujourd'hui ; quatre jours bouclés ouvrent le coffre de la semaine.
- **Challenges du mois** : un physique, un technique, un en match, un libre. Ils s'ouvrent dans **une fenêtre par-dessus l'écran** (`ChallengesProvider`, posé par la coque ; `useChallenges().ouvrir()`, ou un lien `…#challenges`), quatre lignes compactes, le détail au toucher ; `/challenges` n'est plus qu'une redirection. On dit « Challenges » partout, jamais « Défis ». Posés depuis `catalogue-challenges.ts` par le cron (`assurerChallenges`, mois courant et suivant), modifiables par le staff (`/coach/challenges`). Un essai rapporte 30 XP, une réussite 150 (200 en match). **Aucun classement général** : seuls les records de VPF (`vpf_records()`, une marque par épreuve) sont visibles de tous.
- **Barème** (20/12/2026) : action du planning 10 XP, mais 5 pour les gestes d'hygiène quotidiens (`xpEvenement` : dormir, repas, hydratation), séance 30, et **5 XP de Mental à la première action cochée d'une journée** (`activeDay` : la régularité nourrit le Mental). Toujours passer par `xpEvenement`, jamais `XP_VALUES.eventDone` en dur.
- **Le gain se voit** : `useJeu().gagner(xp, axe, élément)` fait partir une onde du bouton, la pastille « +10 XP » file vers la barre et des orbes à la couleur du domaine descendent vers l'onglet Ma carte, qui sursaute et écrit « +10 Physique ». Un plein écran qui porte `xp` et `axe` relance le même envol à sa fermeture (`montrer`, sans recompter). Le son du check monte d'une note à chaque validation enchaînée (`successFeedback`) ; niveau, record et coffre ouvrent la fête plein écran (`Jeu.tsx`). Le dernier niveau fêté est gardé sur le téléphone (`vpf-niveau-<id>`).
- Après une action du joueur : `revaliderJoueur()` (`revalider.ts`) — tous ses écrans lisent les mêmes données.

## Illustrations et ballons

Toutes faites dans Google Flow, détourées, dans `public/jeu/` ; on les pose avec `<Illu nom="…" />` et `<Ballon jours={…} />`, jamais une icône lucide à la place d'une illustration existante.

- **Ajouter des illustrations** : une planche 3 × 3 sur fond blanc → `assets-sources/flow/planches/pN.jpg`, les neuf noms dans `planches.mjs`, puis `node scripts/icones-jeu.mjs pN`.
- **Refaire un ballon animé** : `assets-sources/flow/ballons/<nom>.mp4` (3 s, même image au début et à la fin ; gardé en local, ignoré par git), puis `node scripts/ballons-animes.mjs <nom>` ; les réglages par ballon sont en tête du script. Sous 48 px, `Ballon` charge la version `-mini`.

## Zoom et vidéos

- **Pas de zoom natif** : le pinch-to-zoom faisait blanchir la page (WebKit). Il est coupé à trois niveaux — `userScalable: false` (viewport), `touch-action: pan-x pan-y` sur `html` (globals.css), garde `gesturestart` (`NoPinchZoom`, layout racine). Un contenu qui doit se zoomer le fait explicitement (`SessionSheet` : fiche en plein écran défilable).
- **Vidéos YouTube** : l'iframe porte `referrerPolicy="strict-origin-when-cross-origin"` (sans Referer, YouTube renvoie l'erreur 153 dans la PWA installée) et la carte joueur garde un lien « Ouvrir dans YouTube » en secours. Les vidéos des séances sont dans `library_sessions.youtube_url` ; la colonne `video_url` (0023, bucket `videos`) existe mais n'est branchée nulle part.
