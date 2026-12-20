---
paths:
  - "src/lib/channels.ts"
  - "src/lib/conversations.ts"
  - "src/lib/attachments.ts"
  - "src/lib/recent-thread.ts"
  - "src/app/actions/messages.ts"
  - "src/app/actions/groups.ts"
  - "src/components/messages/**"
  - "src/app/?coach?/coach/messages/**"
  - "src/app/?parent?/parent/messages/**"
  - "src/app/?player?/messages/**"
  - "src/app/?player?/annonces/**"
  - "src/app/?coach?/coach/annonces/**"
---
# Messagerie : fils par rôle et messages riches

(Repris de CLAUDE.md, 2026-11-20.)

## Messagerie : des fils par rôle, rendu WhatsApp (0048 — 15/10/2026)

Un joueur a **un fil par rôle** (`conversation_messages.channel`), pour **toutes les offres** — comme des groupes WhatsApp :

| Fil | Le lisent |
|---|---|
| `global` « Global » | joueur, parents, tout le staff du joueur, admins |
| `referent` « Référent · prénom » | joueur, son coach référent (`players.coach_id`), admins |
| `technique` « Technique · prénom » | joueur, le coach **technique** de son groupe, admins |
| `physique` « Physique · prénom » | joueur, le coach **physique** de son groupe, admins |
| `parents` « Parents » | parents + tout le staff du joueur + admins — **jamais le joueur**. Les rapports du 28 partent ici. |
| `legacy` « Ancien fil · prénom » | archives des anciens fils privés (avant 0048) : joueur, admins, ancien porteur — **lecture seule** |

Points structurants :

- **Un fil appartient au rôle, pas à la personne** : quand le coach technique d'un groupe change, le nouveau reprend le fil et son historique. Le rôle se pose dans l'onglet Admin, menu ⋯ d'un membre du staff (`group_staff.role`, un seul titulaire par rôle et par groupe, `setStaffRole`). Pas de titulaire = pas de fil (on ne peut pas y écrire).
- La RLS (`can_read_channel`, `can_write_channel`, 0048) est seule juge ; `src/lib/channels.ts` nomme et filtre les fils (identifiant `?canal=` : `global`, `technique`… ou `legacy:<id>`), `src/lib/conversations.ts` dit qui voit quoi (`getConversationChannels(…, { viewer: "player" | "parent" | "coach" | "admin" })`, `getChannelHolders`). `channel_admin_id` ne sert plus qu'aux archives `legacy`.
- **Côté joueur, la discussion est déjà ouverte** (demande de Lucas, 20/12/2026) : `/messages` ouvre le fil du **référent**, les autres sont au-dessus, à un toucher (`Messagerie`, chargé par `PageMessages`) ; `/messages/<canal>` est le même écran sur le fil demandé (liens des push). Les fils portent le prénom de la personne (`nomDuFil`), Global s'appelle « Équipe » et **n'apparaît que s'il porte un non-lu ou qu'une notification l'ouvre** (demande de Lucas, 20/12/2026 ; les messages automatiques y arrivent, ne pas le masquer tout à fait). Les messages du club ne sont que dans le menu. Le cadre vit entre la barre du haut et celle du bas, et prend tout l'écran quand le clavier sort. Les anciens liens `/parametres?canal=…` y renvoient.
- **Un seul préparateur** : quand un seul des rôles technique / physique a un titulaire dans le groupe, le joueur lit « Physique et technique » (`unSeulPreparateur`, `lib/channels.ts`), avec sa propre illustration (`fil-prepa`). Rien en base ; nommer un second coach rend à chacun son fil. Le staff, lui, garde le nom du rôle.
- **Message à tous** (0057) : le staff écrit à tous les joueurs, ou à une offre (`/coach/annonces`, `AnnoncesStaff`, ouvert à tout le staff) ; le joueur le lit dans le menu, « Messages du club » (`/annonces`), avec un push. Ce n'est pas un fil : on n'y répond pas, et le staff voit « lu par x/y » (`annonces_portee()`, `annonces_lectures()`).
- **Rendu WhatsApp ailleurs** (parent, fiche joueur, `/coach/messages`) : `ConversationPanel` = liste des discussions (avatar par rôle, dernier message, heure, pastille verte) + discussion ouverte, côte à côte quand le conteneur est large (container query `@2xl`), l'une puis l'autre sinon ; bulles vertes à droite pour soi, blanches à gauche avec le prénom en couleur, heure dans la bulle, séparateurs de jour, fond `.wa-wallpaper`, barre de saisie grise et bouton rond vert.
- **Notifications** : le joueur pour ses fils (pas Parents), les parents pour Global et Parents, le titulaire du rôle pour son fil (le référent pour Global et Parents) ; un message de la famille dans Global ou Parents prévient aussi les admins. Titre « Prénom · Fil · joueur ».
- **Pastilles** : un admin LIT tout mais ne s'allume que sur SES fils (Global, Parents, et ceux dont il tient le rôle) — `myKinds` dans conversations.ts, même périmètre pour la pastille, la liste et `/coach/messages`.
- `conversation_reads` porte un marqueur **par fil** (index unique sur joueur, lecteur, fil). Ne jamais y remettre un upsert PostgREST — passer par `touchRead` (update puis insert, doublon 23505 toléré).
- `/coach/messages` est la **boîte de réception WhatsApp du staff** (entrée « Messages » du menu) : toutes mes discussions, tous joueurs confondus, liste à gauche, discussion à droite.

## Messages riches : pièces jointes, vocaux, édition (0036)

Un message porte au plus **une** pièce jointe (`attachment_path/kind/name/size/duration`) et peut n'avoir que ça — le corps est facultatif dès qu'un fichier l'accompagne, jamais vide sans lui.

- **Bucket `messages` PRIVÉ**, contrairement à `avatars`/`videos`/`fiches`. On ne stocke jamais d'URL en base, seulement le chemin : `getConversationMessages` fabrique des URL signées (service_role) après que la RLS a prouvé l'accès au canal. Ne jamais rendre ce bucket public ni servir `attachment_path` tel quel.
- Le chemin est `<player_id>/<uuid>.<ext>` : c'est **le premier dossier qui porte l'accès** (`can_access_message_file`). Un upload hors du dossier du joueur est refusé côté storage *et* par `cleanAttachment`.
- Le fichier part **avant** le message (upload direct navigateur, une server action plafonnerait à quelques Mo). Corollaire : un dépôt abandonné doit être nettoyé — `discardMessageAttachment`. Supprimer un message supprime son fichier.
- Les photos sont **réduites côté client** (1600 px, JPEG 0.82) avant l'upload ; l'original repart tel quel si le navigateur ne sait pas décoder (HEIC).
- **Édition** : seul le corps (`grant update (body)` — la pièce jointe et le canal ne se réécrivent pas). `edited_at` est posé par un trigger, jamais par le client, et l'interface affiche « modifié ». Qui édite (0051) : l'auteur, et **un admin sur tout message du staff ou automatique** (`is_staff_profile`, prop `moderator` de `ConversationPanel` / `MessageThread` → menu ⋯ sur ces bulles) — jamais un message d'un joueur ou d'un parent, qui se modère en supprimant.
- **Temps réel** : `conversation_messages` est publiée (`supabase_realtime`) ; l'événement sert de simple signal, la lecture repasse par la server action sous RLS (l'événement ne porte ni le nom de l'auteur ni l'URL signée). Le sondage 30 s reste en filet.
- **Entrée n'envoie qu'à la souris** (`pointer: fine`). Au doigt elle saute une ligne — un téléphone n'a pas de touche Maj, et le retour à la ligne était impossible.
- **Un fil s'ouvre toujours sur le dernier message.** Poser `scrollTop` au montage ne suffit pas : dans la fiche joueur, `Tabs` monte tous ses contenus et masque les inactifs (`display: none`), donc le fil naît à hauteur nulle. C'est un `ResizeObserver` sur le contenu qui recale — ne pas le remplacer par un simple effet de montage. Même piège pour la zone de saisie (`MessageComposer`) : cachée, elle mesure 0 ; elle est remesurée quand sa largeur change.

## Réactions et onglets du joueur (20/12/2026)

- **Réactions** (0058, `message_reactions`) : un emoji par personne et par message, parmi six (`REACTIONS` dans `types.ts`, liste dupliquée dans le check SQL). Les policies interrogent `conversation_messages` : qui lit un message peut y réagir, rien d'autre à maintenir. `reactToMessage` (pose, change, `null` retire), lues dans `withSenders` ; table absente = pas de réactions, sans erreur.
- **Onglets du joueur** : une personne se montre par sa photo (`ConversationChannel.avatarUrl`, lue par le service_role côté joueur seulement) ou son initiale, jamais par un dessin générique ; seul le fil Équipe garde une illustration. Le nom n'est écrit que dans l'onglet.
