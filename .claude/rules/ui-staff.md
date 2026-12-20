---
paths:
  - "src/components/ui/**"
  - "src/components/coach/**"
  - "src/app/?coach?/**"
---
# Interface staff : le système visuel (refonte du 3/9/2026)

(Repris de CLAUDE.md, 2026-11-20.)

Le côté coach/admin a sa passe de design, distincte de la charte joueur (`front-joueur.md`). Les règles, dans `src/components/ui/` :

- **Deux niveaux de surface** : `Card` (blanc, ombre) = **ce qui demande une action** (répondre, saisir, valider) ; `Section` (plate, sur-titre + filet) = ce qui se consulte. Ne pas remettre une liste consultative dans une Card.
- **Une pilule par ligne au plus** (`Badge`). `neutral` est en creux (liseré, sans fond) ; `danger`/`warning` = à traiter / à surveiller ; `success` = confirmation ponctuelle, jamais un état permanent (« aucune alerte » ne se dit pas en vert, il ne se dit pas). `navy` = étiquette forte (offre, rôle).
- **Trois niveaux de titre** : `PageHeader` → `CardTitle` → `SectionTitle` (sur-titre capitales espacées).
- **`Row`** = la ligne de liste commune (joueurs, boîte de réception, coachs, santé, activité) : pastille rouge à gauche réservée à « attend une action », valeur à droite. Avec `href`, seul le corps est un lien — la zone `right` peut porter un bouton ou un menu sans imbriquer deux `<a>`.
- **`StatStrip`** remplace les grilles de `StatCard` côté staff (bandeau de chiffres sur une ligne).
- **`DisclosureBar`** = le geste unique du « secondaire » : une rangée d'icônes, un panneau déplié à la fois, contenus montés d'entrée (`hidden`). Joueurs (Inviter, admin). L'accueil n'en a plus : il ne montre que ce qui demande une action.
- **Navigation** : 5 onglets en bas (Jarvis · Accueil · Joueurs · Planning · Séances), plus **Admin** pour un admin ; Message à tous, Challenges, Relais messages (admin) et Réglages dans `StaffMenu` (initiales, en haut à droite, posé par le layout). La pastille de non-lu est sur **Joueurs**.
- **Deux signatures basket, pas de décor** : le `StatStrip` est un **tableau d'affichage** (fond navy, liseré or, chiffres Barlow — le seul élément sombre d'une page, en haut ; l'accueil n'en a plus, il vit sur Admin et les fiches coach) ; `PageHeader` porte les **lignes du demi-terrain** en filigrane (`CourtLines`, 6 % d'opacité). Ne pas ajouter d'illustration, de ballon ni d'icône « basket » ailleurs : la signature tient parce qu'elle est discrète et unique. Deux exceptions, parce qu'on y montre ce que le joueur voit : les challenges (`/coach/challenges`) et le radar de la fiche (`RadarStaff`).
- Une `Row` avec `href` mais sans `right` affiche un chevron : une ligne cliquable se signale toujours.
- **Une seule liste de joueurs** (`/coach/joueurs`, `PlayersList`) à quatre vues — Messages / Discipline / Santé / Semaine — alimentées par `getHealthByPlayer` et `getWeekTracking` (`src/lib/coach-data.ts`). Les listes « Santé » et « Discipline » du dashboard vivent dans la DisclosureBar ; le « Suivi par joueur » du planning a disparu au profit de la vue Semaine. `RowMenu` (⋯) sur chaque ligne : Écrire · Fiche · Disponibilité. **Tri par défaut « Priorité »** : message en attente, puis douleur ≥ 5, puis discipline faible, puis A → Z.
- **Fiche joueur : 5 onglets** — Messages (premier, pastille) · Semaine (sous-onglets Planning / Bilans / Habitudes — le sous-onglet **Planning sert à planifier** : bandeau « Semaine en cours » (jauge + 7 jours), puis `DisclosureBar` Focus / Pointages / Historique, puis la semaine type ; l'éditeur (`PlanningEditor`, partagé avec l'écran joueur) garde son formulaire **replié** : bouton général en tête ou « + » sur chaque jour, qui l'ouvre sous ce jour avec le jour présélectionné ; le champ Jour est **multi-sélection** — `addPlannedEvent` accepte `weekday: number | number[]`, crée une ligne par jour libre et signale les jours déjà pris à cette heure au lieu de tout refuser) · Programme (sous-onglets Technique / Physique / Routine / Hygiène via `Tabs variant="sub"`) · Stats · Fiche (profil, notifications, parents, objectifs, notes privées). `?onglet=<clé>` ouvre directement un onglet (`Tabs initialKey`). Jusqu'à 5 onglets, `Tabs` est un bloc segmenté pleine largeur (tous visibles) ; au-delà, une bande qui défile. La **tête de fiche** est alignée sur le fil ouvert : nom + WhatsApp + menu ⋯ (dispo dedans, plus de sélecteur à trois boutons), puis une ligne de pilules — dispo, offre, semaine, dernier check-in.
- **Relais admin** (`InboxList`, `/coach/messages`) : réponse depuis la liste (la ligne se déplie sur un `MessageComposer` complet), filtre Non lus, recherche. Le fil ouvert porte une ligne de contexte (dispo, discipline, dernier check-in) et un lien vers la fiche.
