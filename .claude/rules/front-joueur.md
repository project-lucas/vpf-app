---
paths:
  - "src/app/?player?/**"
  - "src/app/globals.css"
  - "src/app/layout.tsx"
  - "src/components/editorial/**"
  - "src/components/NoPinchZoom.tsx"
  - "src/components/SessionSheet.tsx"
  - "src/components/YouTubeEmbed.tsx"
  - "src/components/sessions/**"
  - "src/components/library/**"
---
# Front joueur : thème éditorial, zoom, vidéos YouTube

(Repris de CLAUDE.md § « Conventions transverses », 2026-11-20. Les conventions valables partout — heure de Paris, gamification dérivée, pas de `router.refresh()` — restent dans CLAUDE.md.)

- **Design « éditorial » joueur** : les écrans joueur redessinés utilisent le thème « Retro Varsity » scopé sous la classe `.ed`, composants dans `src/components/editorial/`. Ne pas mélanger avec le style navy d'origine hors de ce scope.
- **Pas de zoom natif** : le pinch-to-zoom faisait blanchir la page (WebKit). Il est coupé à trois niveaux — `userScalable: false` (viewport), `touch-action: pan-x pan-y` sur `html` (globals.css), garde `gesturestart` (`NoPinchZoom`, layout racine). Un contenu qui doit se zoomer le fait explicitement (`SessionSheet` : fiche en plein écran défilable).
- **Vidéos YouTube** : l'iframe porte `referrerPolicy="strict-origin-when-cross-origin"` (sans Referer, YouTube renvoie l'erreur 153 dans la PWA installée) et la carte joueur garde un lien « Ouvrir dans YouTube » en secours. Les vidéos des séances sont dans `library_sessions.youtube_url` ; la colonne `video_url` (0023, bucket `videos`) existe mais n'est branchée nulle part.
