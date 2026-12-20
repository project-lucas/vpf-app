---
paths:
  - "src/middleware.ts"
  - "src/lib/auth.ts"
  - "src/lib/coach-data.ts"
  - "src/app/?auth?/**"
  - "src/app/auth/**"
  - "src/app/?coach?/**"
  - "src/app/actions/admin.ts"
  - "src/app/actions/auth.ts"
  - "src/components/coach/CoachInvitations.tsx"
---
# Rôles et accès : admins, onglet Admin, middleware

(Repris de CLAUDE.md § « Routing par rôle (App Router) », 2026-11-20. Les trois groupes de routes sont listés dans CLAUDE.md.)

**Les admins utilisent l'interface coach** (ils encadrent leurs propres joueurs) avec en plus l'onglet **Admin** (`/coach/admin`, 5e onglet de la barre du bas) : le regard sur tout le service — tableau d'affichage du club, coachs et leur travail (bilans reçus/répondus, fils sans réponse > 24 h, programmes incomplets, dernière activité), joueurs par offre Perf / Formation, annonces, création de coach et invitation d'un joueur (panneau « Nouveau joueur », avec choix du coach référent — `CoachInvitations` prop `coaches`). Les fiches coach restent sous `/coach/club/<id>` (invitations, réaffectation, archivage) ; `/coach/club` redirige vers `/coach/admin`. L'admin invite aussi **ses propres** joueurs directement depuis `/coach/joueurs` (même composant `CoachInvitations`, `coachId` = lui-même). **Inviter est réservé aux admins** : un coach classique ne voit pas le panneau et `createInvitation` / `deleteInvitation` passent par `requireAdmin` — c'est un admin qui affecte ses joueurs à un coach. Conséquences structurantes :

- Les pages coach passent un `coachId` explicite à `getPlayersWithDiscipline` (la RLS renvoie TOUS les joueurs à un admin — sans ce filtre, il verrait tout le club dans « ses » joueurs).
- Les pages `/coach/admin` et `/coach/club/*` vérifient `role === "admin"` côté serveur et redirigent sinon (le middleware ne distingue pas coach/admin sous `/coach`).
- `getNavRole()` (`src/lib/auth.ts`) donne le rôle sans requête DB dans le cas courant (cookie `vpf-nav`) — pour adapter l'UI, jamais comme preuve d'autorisation.

`src/middleware.ts` est le garde central : session Supabase + redirection stricte par rôle (joueur → préfixes joueur, coach/admin → `/coach`), blocage des joueurs archivés, redirection onboarding. Le rôle est mis en cache 15 min dans le cookie httpOnly `vpf-nav` (lié à l'user id) pour éviter une requête `profiles` à chaque navigation — seuls les états stables sont cachés, les états transitoires (onboarding, archivage) re-vérifient la base.

## Mot de passe oublié (repris de « Le service tenu », 0049 — 15/10/2026)

- **Mot de passe oublié** : le lien revient sur `/auth/callback` (échange du code PKCE ou `token_hash`), puis `/nouveau-mot-de-passe`. Le middleware laisse passer `/auth/*` et ouvre `/nouveau-mot-de-passe` à tout compte connecté. Lien expiré → `/login?lien=expire`.
