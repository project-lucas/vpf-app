#!/usr/bin/env node
// Extraits de la banque Ocular Sounds (hors dépôt, sur le PC de Lucas) servis par l'app.
//   node scripts/sons-ocular.mjs   → public/sounds/<nom>.mp3  (mono, coupé au premier son, fondu, 96 kb/s)
// Les sons sont joués par src/lib/feedback.ts (Web Audio) ; le synthé y reste en secours.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const OCULAR = process.env.OCULAR_DIR || 'C:/Users/potier/YouTube/sons/ocular'
const SONS = join(process.cwd(), 'public', 'sounds')
const V = 'Vector/Vector - Designed'
const F = 'Felt'

const EXTRAITS = {
  tap:      { source: `${V}/Click/UIClick_CLICK-Tile Click_Ocular_Vector.wav`, duree: 0.25, fondu: 0.08, lufs: -22 },
  nav:      { source: `${V}/Click/UIClick_CLICK-Click Selection Pointer 01_Ocular_Vector.wav`, duree: 0.3, fondu: 0.1, lufs: -22 },
  ouvre:    { source: `${V}/Pop-Up/UIAlert_POPUP-Tonal PopUp 01_Ocular_Vector.wav`, duree: 0.5, fondu: 0.2, lufs: -21 },
  envoi:    { source: `${V}/Movement/Whoosh/UIMvmt_WHOOSH-Airy Tonal Whoosh 01_Ocular_Vector.wav`, duree: 0.6, fondu: 0.25, lufs: -23 },
  succes:   { source: `${F}/Designed Pure Pings/G/DSGNMisc_PURE-Designed Pure Piano Ping G 03_Ocular_Felt.wav`, duree: 0.8, fondu: 0.4, lufs: -20 },
  jour:     { source: `${F}/Natural Piano Pings Chords/Major/MUSCKeyd_NATURAL CHORD-Major Piano Chord Cmaj 01_Ocular_Felt.wav`, duree: 1.6, fondu: 0.9, lufs: -19 },
  record:   { source: `${V}/Pop-Up/UIAlert_POPUP-High Marimba Long_Ocular_Vector.wav`, duree: 1.4, fondu: 0.7, lufs: -19 },
  semaine:  { source: `${F}/Natural Piano Pings Chords/Major/MUSCKeyd_NATURAL CHORD-Major Piano Chord Gmaj 01_Ocular_Felt.wav`, duree: 2.2, fondu: 1.2, lufs: -18 },
}

mkdirSync(SONS, { recursive: true })
for (const [nom, e] of Object.entries(EXTRAITS)) {
  const source = join(OCULAR, e.source)
  if (!existsSync(source)) { console.error(`introuvable : ${source}`); process.exitCode = 1; continue }
  execFileSync('ffmpeg', [
    '-nostdin', '-y', '-loglevel', 'error', '-i', source,
    '-map', '0:a', '-map_metadata', '-1', '-vn',
    '-af', [
      'silenceremove=start_periods=1:start_threshold=-45dB',
      `atrim=0:${e.duree}`,
      `afade=t=out:st=${(e.duree - e.fondu).toFixed(2)}:d=${e.fondu}`,
      `loudnorm=I=${e.lufs}:TP=-1.5:LRA=7`,
    ].join(','),
    '-ac', '1', '-ar', '44100', '-b:a', '96k', join(SONS, `${nom}.mp3`),
  ])
  console.log(`✓ ${nom}`)
}
