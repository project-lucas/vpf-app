---
paths:
  - "src/lib/kickoff*.ts"
  - "src/lib/agenda.ts"
  - "src/app/actions/kickoff.ts"
  - "src/app/actions/auth.ts"
  - "src/components/coach/HomeCells.tsx"
  - "scripts/google-agenda.gs"
  - "scripts/check-agenda.mjs"
---
# Visio de départ : l'intégration automatique d'un joueur (0055, 07/12/2026)

Un admin invite un joueur, la visio de départ se cale sans personne : inscription terminée → message d'accueil dans Global → réponse de la famille → rendez-vous d'une heure dans le Google Agenda de Lucas → confirmation.

- **Seule conversation où un message part sans clic du staff.** Les textes sont donc FIXES (`kickoff-slots.ts`) : Jarvis lit la réponse (`understand`, sortie Zod : intention + disponibilités), il n'écrit jamais ce qui part. Ne pas lui faire rédiger ces messages.
- **Éteint tant que l'agenda n'est pas branché** (`isKickoffReady` : `AGENDA_URL`, `AGENDA_SECRET`, `KICKOFF_HOST_ID`, plus la clé du modèle). Les messages sont signés par `KICKOFF_HOST_ID` (Lucas), pas par le référent : c'est lui qui fait les visios, même pour un joueur suivi par Maxime.
- **Google Agenda = un script Apps Script** (`scripts/google-agenda.gs`) déployé dans le compte Google de Lucas ; pas de projet Google Cloud ni de jeton. `npm run check:agenda` vérifie le branchement. Modifier le `.gs` oblige à le recoller et à publier une nouvelle version du MÊME déploiement (l'URL ne change pas).
- **Déclencheurs** : `completeOnboarding` (accueil) et `sendConversationMessage` (message de la famille dans Global), tous deux par `after()` ; le cron Jarvis (10 min, `runKickoffs`, avant les brouillons) rattrape. On attend 20 s après un message pour laisser finir d'écrire.
- **Règles de créneau** (`chooseSlot`) : 1 heure, du lundi au samedi, début à 15h au plus tôt et fin à 19h au plus tard (heures données par Lucas le 07/12/2026), jamais dans moins d'une heure, à 30 jours au plus, libre dans l'agenda. Ces heures sont annoncées dans le message d'accueil (`KICKOFF_HOURS_FR`). Pris → deux heures proches proposées.
- **État** : `kickoff_bookings` (une ligne par joueur : `asked` / `scheduled` / `manual`), écrit en service_role, `version` + `message_id` = verrou (un message, un traitement). « Faite » reste `players.kickoff_done_at`.
- Un message traité reçoit un brouillon `dismissed` (`closeMessage`) : il n'est plus « à répondre ». S'il contient aussi autre chose (`needsHuman`), ou parle d'autre chose, il suit le circuit normal. Quatre relances sans créneau ou trois échecs → `manual` + push à Lucas.
- Joueurs inscrits avant `AUTO_FROM` : rien d'automatique, un admin clique « Proposer » dans la colonne Visio départ.
