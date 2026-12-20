---
paths:
  - "src/lib/session-profiles.ts"
  - "src/lib/session-suggestions.ts"
  - "src/lib/programmes.ts"
  - "src/lib/weekdays.ts"
  - "src/app/actions/coach.ts"
  - "src/components/coach/WeekdayPicker.tsx"
  - "src/components/coach/SessionSuggestionsCard.tsx"
  - "src/components/sessions/**"
  - "src/components/library/**"
  - "src/app/?coach?/coach/joueurs/**"
  - "src/app/?coach?/coach/bibliotheque/**"
  - "src/app/?player?/seances/**"
---
# Séances : plusieurs jours, suggestions par poste et par douleur

(Repris de CLAUDE.md, 2026-11-20.)

## Séances sur plusieurs jours (sans migration)

Une affectation = un jour = **un pointage** (`session_completions` référence l'affectation, pas la séance — modèle 0035). « Lundi et jeudi » = deux lignes, « chaque jour » (case à cocher du `WeekdayPicker`) = sept. `assignSession(sessionId, playerIds, weekdays[])` dédoublonne **par jour** ; la case « Chaque jour » n'est pas réservée aux routines, c'est juste un raccourci. Côté joueur, l'onglet Programme (`ProgrammeView`) lit par jour : une séance vedette, les autres dessous, et la séance ouverte en plein écran (`SeanceOuverte`) où elle se valide.

## Séances suggérées par poste et par douleur (15/10/2026)

- **Les vidéos du catalogue ont été analysées** (12 images par vidéo, lues séance par séance) : `src/lib/session-profiles.ts` porte, pour chaque séance, ce que montre la vidéo, une note par poste (0 = hors sujet, 3 = cœur du poste), l'impact, les zones à ménager (`avoidIf`) et celles qu'elle soigne (`helpsIf`). Fichier **généré** : une séance ajoutée plus tard n'a pas de profil et n'est simplement pas suggérée tant qu'on ne l'a pas analysée.
- **Le moteur** (`src/lib/session-suggestions.ts`, `suggestSessions`) croise le poste (`players.position`), les **douleurs** (zone lue dans la note santé des 3 derniers bilans en gêne / blessure : dos, genou, cheville, épaule — `painZonesFromNotes`) et les séances déjà affectées. Une séance qui charge une zone douloureuse est écartée ; une routine qui la soigne passe en tête, la séance DÉDIÉE à la zone avant une séance générale (« douleur au dos → Santé du dos »). À note égale, le choix varie les **familles** (un dribble, un tir, une finition plutôt que trois dribbles ; en physique, la qualité dominante). Les séances déjà affectées qui chargent la zone douloureuse sont signalées « à mettre en pause » (`assignedConflicts`). Rien n'est stocké.
- **Fiche › Programme** : `SessionSuggestionsCard` en tête (jours à cocher, « Affecter » d'un clic), et la fenêtre « Affecter une séance » trie le catalogue par adéquation au poste, avec « Conseillée pour son poste » / « Déconseillée : douleur … ».
- **Jarvis** : `get_player_details` renvoie `douleursReperees` et `seancesSuggerees`, `search_sessions` le contenu de chaque vidéo et ses zones ; il ne propose pas une séance à éviter pour une douleur du joueur.
