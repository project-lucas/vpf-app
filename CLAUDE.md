# CLAUDE.md — VPF App

## Ce projet
VPF — Centre de Performance : PWA mobile-first de suivi de joueurs de basket (planning, séances, discipline, gamification, bilans, push).
Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (auth, Postgres, RLS) · Web Push (VAPID) · Vercel.
Toute l'UI, les commentaires et les données sont en **français**. **La base Supabase est celle de la PROD.**

## Commandes
```bash
npm run dev          # serveur de dev (port 3000, ou 3001 si occupé — lire la sortie)
npm run demo         # toute l'app sur une base inventée, en mémoire (port 3100) : essais sans toucher la prod, fichiers et vocaux compris
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run migrate      # applique supabase/migrations/*.sql (idempotent, via DATABASE_URL)
npm run seed         # données de démo (admin, coachs, joueurs — mdp vpf-demo-2026)
npm run seed:programmes  # séances des programmes par poste (contenu de prod)
npm run setup:cron   # (ré)installe le job pg_cron dans Supabase + test bout en bout
npm run check:cron   # dernières exécutions du cron + codes HTTP
```
Il n'y a **pas de suite de tests** — la validation standard est `npm run typecheck` + `npm run lint`.

## ⚠️ Pièges critiques
- **Ne jamais lancer `npm run build` pendant que `npm run dev` tourne** : ça corrompt `.next`. Valider avec typecheck + lint uniquement.
- **La prod et le local partagent la même base Supabase** : mêmes comptes, mêmes données. Toute migration ou seed appliqué en local touche la prod (ne pas relancer `npm run seed` : mémoire `vpf-comptes-reels`).
- **`git push` ne déploie rien** (projet Vercel non connecté au repo). Déployer = `vercel deploy --prod` puis `vercel alias set <url-du-déploiement> vpf-app.vercel.app` (l'alias est manuel, il ne suit pas tout seul).
- L'URL de prod est `vpf-app.vercel.app` — **pas** `vpf.vercel.app` (domaine tiers).

## Architecture
- **Routing par rôle** (layout et navigation propres) : `src/app/(player)/` — seances (Programme), planning, carte (Ma carte), dashboard (Stats), messages, challenges, annonces, parametres (profil) ; `src/app/(coach)/coach/` — dashboard, planning, joueurs, bibliothèque, annonces, challenges, club, paramètres ; `src/app/(auth)/` — login, invitation/[token], onboarding. Les admins utilisent l'interface coach + onglet Admin ; `src/middleware.ts` est le garde central ; `getNavRole()` sert l'UI, jamais de preuve d'autorisation (détail : règle `roles-acces`).
- **Mutations : server actions uniquement** — toutes les écritures passent par `src/app/actions/` (auth, planning, player, jeu, messages, coach, admin…). Pas de route API pour les mutations ; la seule route API est `GET /api/cron/notifications` (sécurisée par `CRON_SECRET`), appelée toutes les 10 min par un job `pg_cron` + `pg_net` **dans Supabase** (la base appelle l'endpoint de prod elle-même).
- **Deux niveaux d'accès Supabase** :
  - `src/lib/supabase/server.ts` / `client.ts` — client standard soumis à la RLS. Utiliser `getAuthProfile()` (`src/lib/auth.ts`) pour récupérer user + profil côté serveur.
  - `src/lib/supabase/admin.ts` — `createAdminClient()` avec `service_role`, contourne la RLS. **Uniquement** côté serveur, réservé aux flux privilégiés : consommation atomique de token d'invitation, onboarding, archivage + ban auth, cron.
  - La sécurité repose sur la RLS (migration `0002`) : un joueur ne voit que ses données, un coach que ses joueurs actifs (helper SQL `is_coach_of`), colonnes sensibles (`role`, `coach_id`, `status`…) protégées par column grants. Ne pas « réparer » un problème d'accès en passant au client admin — vérifier d'abord la policy.
- **Migrations** : `supabase/migrations/0001…00NN_*.sql`, numérotées, appliquées dans l'ordre par `npm run migrate` (idempotent). Toute évolution de schéma = nouveau fichier numéroté, jamais de modification d'une migration existante.

## Conventions transverses
- **Dates/heures : tout est calculé en heure de Paris** via `src/lib/dates.ts` (le serveur Vercel est en UTC). Ne jamais utiliser `new Date()` brut pour de la logique métier de jour/heure.
- **Gamification dérivée, jamais stockée** : XP, niveaux, badges (`src/lib/gamification.ts`) sont recalculés depuis les données existantes (événements pointés, habitudes, séances, matchs). Ne pas ajouter de colonne de compteur XP. Un seul calcul : `getEtatJeu` (`src/lib/jeu/etat.ts`).
- Après une action serveur, ne pas rajouter de `router.refresh()` (passe perf : revalidation gérée par les actions, `staleTimes` 30 s). Côté joueur, l'action appelle `revaliderJoueur()`.

## Le reste : règles par zone (`.claude/rules/`)
Elles se chargent seules quand on touche leurs fichiers. Pour une question sur un sujet sans ouvrir de fichier, lire la règle.
| Règle | Sujet |
|---|---|
| `roles-acces.md` | admins dans l'interface coach, onglet Admin, invitations, middleware, mot de passe oublié |
| `offres.md` | offres perf / formation (`src/lib/offers.ts`) |
| `messagerie.md` | fils par rôle (0048), message à tous (0057), pièces jointes, vocaux, édition (0036) |
| `pastilles-boite-staff.md` | pastilles de non-lu, boîte de réception dans Joueurs |
| `accueil-staff.md` | moteur d'alertes, groupes (0040), accueil tableau, Claude du matin, journal |
| `ui-staff.md` | système visuel staff (Card/Section, Badge, Row, navigation, fiche joueur) |
| `jarvis-file.md` | file « Aujourd'hui » (0046), « À répondre », debrief, douleur, garde-fous (0049) |
| `jarvis-chat-tableau.md` | Jarvis chat et outils, tableau enrichi, liste Joueurs, avatar (0045) |
| `visio-depart.md` | visio de départ automatique (0055), Google Agenda |
| `rituels-matchs.md` | messages auto « VPF », portes bilan / match, niveau adverse, carte de tirs (0043) |
| `seances.md` | séances sur plusieurs jours, suggestions par poste et par douleur |
| `front-joueur.md` | charte joueur `.ed` (navy, rouge action, or récompense), radar, série, quêtes, challenges, illustrations, zoom, YouTube |

Historique, états d'avancement, comptes et Supabase (ref, bascule du 12/11) : la mémoire du projet (index chargé à chaque session).
