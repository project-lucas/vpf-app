---
paths:
  - "src/lib/conversations.ts"
  - "src/app/actions/messages.ts"
  - "src/components/BottomNav.tsx"
  - "src/components/jeu/NavJoueur.tsx"
  - "src/components/coach/StaffSidebar.tsx"
  - "src/components/coach/StaffMenu.tsx"
  - "src/components/coach/PlayerAvatar.tsx"
  - "src/app/?coach?/coach/layout.tsx"
  - "src/app/?coach?/coach/joueurs/**"
  - "src/app/?coach?/coach/messages/**"
  - "src/app/?player?/layout.tsx"
  - "src/app/?parent?/parent/layout.tsx"
  - "src/app/?parent?/parent/messages/**"
---
# Pastilles de non-lu et boîte de réception du staff

(Repris de CLAUDE.md, 2026-11-20.)

## Pastilles de non-lu : personne ne rate un message

Chaque interface porte la messagerie sur UN onglet, et cet onglet porte la pastille :

| Qui | Onglet | Portée |
|---|---|---|
| Joueur | Messages (`/messages`) ; le bouton du menu porte à part les messages du club non lus | ses canaux |
| Coach / admin | Joueurs (`/coach/joueurs`) | les fils de SES joueurs : ses référés + les joueurs des groupes dont il est staff (`getMyPlayerIds`, filtre explicite) |
| Parent | Messages (`/parent/messages`) | le fil coach & parents de son enfant |

- Le layout (serveur) pose la valeur initiale ; `BottomNav` (`NavJoueur` pour le joueur) la rafraîchit ensuite via `getNavUnreadFlag` (30 s + retour sur l'onglet du navigateur). Sans ce guet, un joueur planté sur son planning ne verrait jamais rien arriver. La valeur vivante **remplace** celle du serveur dès la première mesure, et repart à zéro à chaque navigation.
- Côté staff, la pastille ne suffit pas à savoir QUI attend : la liste des joueurs marque chaque carte concernée et l'Accueil ouvre sur une **Card « N messages en attente »** (un joueur par ligne, bouton Répondre qui ouvre le fil qui attend) puis remonte « Message en attente » **en tête de « À savoir »**.
- Tout part de `getStaffUnreadPlayerIds` (`src/lib/conversations.ts`) — un seul balayage borné pour la barre, la liste et le dashboard. Ne pas en écrire un second ailleurs. *(Puce placée à l'origine sous « À savoir ».)*

## La boîte de réception vit dans Joueurs (vue Messages)

Il n'y a **qu'un seul endroit** pour les fils : la liste des joueurs (`/coach/joueurs`, `PlayersList`), dont la **vue Messages s'ouvre en premier**. L'onglet Messages de la barre du bas a été retiré (doublon avec la fiche) ; **c'est Joueurs qui porte la pastille**. `/coach/messages` ne sert plus qu'au **relais entre admins** (fils privés d'un collègue, entrée « Relais messages » du `StaffMenu`) et à l'ouverture d'un fil par URL ; sans `joueur`, un coach y est redirigé vers Joueurs.

- **Une ligne = UN joueur, jamais un canal.** Pas d'étiquette de canal dans la liste : le fil à ouvrir (celui qui attend, sinon le plus récent) est choisi côté serveur et suit le lien. **Cliquer une ligne ouvre directement la conversation** dans la fiche (`?onglet=messages&canal=…`) — plus de composeur replié dans la liste : on écrit à un seul endroit.
- **La vue Messages ne montre pas l'aperçu du dernier message** (un fil se lit dans le fil) et la charge envoyée au navigateur ne le porte donc plus. En revanche elle dit **tout ce qu'un coach veut savoir avant d'ouvrir** : ligne aérée (`Row airy`) avec un **avatar à initiales** (`PlayerAvatar`) à gauche, le nom, puis une ligne de **signaux** (`PlayerSignals`) — dispo si elle n'est pas « disponible », discipline, semaine fait/prévu, énergie et douleur du dernier check-in, offre. Un signal est **muet s'il n'a rien à dire** (pas de check-in → rien) et **gris tant qu'il n'alerte pas** (rouge : blessé, discipline faible, douleur ≥ 5 ; orange : vacances, énergie ≤ 4). À droite : l'ancienneté du dernier échange, **une pastille rouge à icône message** quand il y a du non-lu, le menu. Les signaux sont du texte, pas des badges : la règle « une pilule par ligne » tient, et l'œil va droit au rouge. Dans les autres vues, l'avatar porte la pastille de non-lu sur son coin (à la place de la pastille de gauche de `Row`).
- **C'est le seul écran staff SANS filtre `coach_id`** : un admin y voit **tout le club** (perf et formation), **ses** joueurs regroupés en tête (`is_mine`, sur-titre « Mes joueurs » / « Autres joueurs du club »), le tri de la vue s'appliquant à l'intérieur de chaque groupe. Un coach ne voit que les siens — la RLS ne lui rend rien d'autre. Ailleurs (Accueil, moyennes, alertes), le filtre `coach_id` reste la règle.
- **La pastille rouge ne va qu'à mes joueurs** : elle dit « ça t'attend », et le fil d'un joueur d'un collègue est à lui. Depuis les groupes (0040), « mes joueurs » = mes référés **et** les joueurs des groupes dont je suis staff (`getMyPlayerIds`) : les deux admins, staff du groupe A, voient donc la même pastille. Le reste du club se lit en gris. C'est ce qui garde l'accord entre la pastille de l'onglet, le brief de l'accueil et `hasStaffUnread`.

- « Mes fils » (`getStaffInbox`) réunit une ligne par **(joueur, canal)** : le fil global de chaque joueur du périmètre demandé (`scope` — par défaut ses joueurs, la liste lui passe tous ceux qu'elle affiche), plus ses propres fils privés s'il est admin. Les fils privés d'un collègue restent sur leur onglet `?fil=<admin>` (`getAdminInbox`) — c'est du relais, pas du quotidien.
- **Tri par récence pure**, non-lus signalés en rouge (pastille pleine + nom en gras + fond `danger-soft`) : l'ordre d'une messagerie, pas d'une file de tâches. Les fils sans aucun message sont repliés dans un `<details>` en bas — sinon quinze lignes « Aucun message » enterrent les vraies conversations.
- Le canal ouvert passe par `?canal=staff|<adminId>` ; `?fil=` ne sert qu'à l'onglet de relais.
- `markConversationRead` fait un `revalidatePath("/coach/messages")` : sans ça, revenir sur la liste dans les 30 s (`staleTimes`) réafficherait en rouge un fil qu'on vient de lire.
