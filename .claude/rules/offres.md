---
paths:
  - "src/lib/offers.ts"
  - "src/lib/hygiene.ts"
  - "src/app/actions/coach.ts"
  - "src/app/actions/hygiene.ts"
  - "src/app/?player?/layout.tsx"
  - "src/app/?player?/carte/**"
  - "src/app/?parent?/parent/hygiene/**"
  - "src/app/?coach?/coach/joueurs/*/PlayerProfileForm.tsx"
  - "src/components/hygiene/**"
  - "src/components/coach/CoachInvitations.tsx"
---
# Deux offres joueur (perf / formation)

(Repris de CLAUDE.md, 2026-11-20.)

Chaque fiche joueur porte une `offer` (`players.offer`, migration 0026) choisie par le **coach** — à l'invitation puis modifiable dans la fiche. Stripe est hors application : rien n'est dérivé d'un paiement.

- `formation` (offre 2) est le **défaut** : tout est développé en mode formation, c'est `perf` qui retire. Une seule différence depuis 0048 : le **suivi d'hygiène**, « Ma journée » dans l'onglet **Ma carte** (les fils de discussion par rôle sont ouverts à toutes les offres). Tout le reste (planning, carte et radar, stats, objectifs, séances, challenges, bilans) est identique ; en Perf, l'axe Hygiène du radar se nourrit du planning seul.
- La liste de ce que chaque offre débloque vit dans `src/lib/offers.ts` — ajouter une restriction = ajouter un helper là, jamais un `=== "perf"` disséminé dans les pages.
- Changer d'offre ne touche **aucune donnée** : le suivi disparaît/réapparaît, l'historique (hygiène, objectifs, progression) reste intact dans les deux sens. Côté coach, tout reste visible quelle que soit l'offre.
- Aucun grant client sur la colonne : l'écriture passe par le service_role après lecture RLS (`setPlayerOffer`), comme `availability`. La saisie d'hygiène est aussi verrouillée en RLS (`is_formation()`).

## Options de l'offre Perf (0054 — 07/12/2026)

Trois options s'ajoutent à l'offre **Perf** seulement, une, deux ou les trois : **Agency** (`AGY`, orange — carrière, CV), **Nutrition** (`N`, vert), **Préparation mentale** (`M`, violet). Colonne `players.upsells` (`text[]`, sans grant client, comme `offer`), définitions dans `src/lib/offers.ts` (`UPSELL_INFO`, `canHaveUpsells`, `toUpsells`). Le staff les coche dans la colonne Offre de l'accueil (`OfferCell` dans `HomeCells.tsx` → `setPlayerUpsells`, `src/app/actions/home.ts`) : un clic sur la lettre ouvre les trois options. Elles ne débloquent encore rien dans l'app : c'est un repère pour le staff.
