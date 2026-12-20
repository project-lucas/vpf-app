// Retours sensoriels de l'app (vibration + sons générés en Web Audio, aucun
// fichier à charger). Trois niveaux de satisfaction, tous dans un registre
// grave et doux (ASMR friendly, pas de fréquences stridentes) :
//   1. successFeedback      — un check (habitude, événement, séance)
//   2. dayCompleteFeedback  — toutes les missions du jour validées
//   3. perfectWeekFeedback  — semaine parfaite, tous les checkpoints dorés
// Les sons sont des extraits d'Ocular Sounds (public/sounds/*.mp3, tirés par
// scripts/sons-ocular.mjs) joués en Web Audio ; le synthé ci-dessous reste en
// secours tant qu'un fichier n'est pas chargé (ou s'il est introuvable).
// À n'appeler que depuis un geste utilisateur, sinon le son peut être bloqué.

let audioCtx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // vibration indisponible (iOS) : le son suffit
  }
}

/** Note douce : sinusoïde avec attaque progressive et extinction naturelle. */
function tone(
  ctx: AudioContext,
  opts: { freq: number; freqEnd?: number; at?: number; dur?: number; gain?: number }
) {
  const { freq, freqEnd = freq * 0.985, at = 0, dur = 0.3, gain = 0.08 } = opts;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Un check : "tick-thock" satisfaisant — attaque brillante nette + corps grave. */
function synth_successFeedback() {
  vibrate(18);
  const ctx = ensureCtx();
  if (!ctx) return;
  tone(ctx, { freq: 1150, freqEnd: 520, dur: 0.05, gain: 0.05 }); // tick brillant (l'attaque du clic)
  tone(ctx, { freq: 320, freqEnd: 150, dur: 0.16, gain: 0.085 }); // thock (le corps)
  tone(ctx, { freq: 160, freqEnd: 78, dur: 0.18, gain: 0.045 }); // sub grave (l'assise)
}

/** Dé-coche / "pas fait" : petit tap sec et discret, sans célébration. */
function synth_tapFeedback() {
  vibrate(12);
  const ctx = ensureCtx();
  if (!ctx) return;
  tone(ctx, { freq: 240, freqEnd: 130, dur: 0.09, gain: 0.05 });
}

/** Journée bouclée : deux notes chaudes en quinte, très consonantes. */
function synth_dayCompleteFeedback() {
  vibrate([35, 60, 45]);
  const ctx = ensureCtx();
  if (!ctx) return;
  tone(ctx, { freq: 262, dur: 0.4, gain: 0.085 }); // do3
  tone(ctx, { freq: 392, at: 0.15, dur: 0.55, gain: 0.1 }); // sol3
  tone(ctx, { freq: 196, at: 0.15, dur: 0.6, gain: 0.04 }); // octave grave discrète
}

/** Record personnel battu : petite fanfare chaude, montée rapide puis note tenue. */
function synth_recordBeatenFeedback() {
  vibrate([40, 60, 40, 60, 80]);
  const ctx = ensureCtx();
  if (!ctx) return;
  tone(ctx, { freq: 220, dur: 0.22, gain: 0.08 }); // la2
  tone(ctx, { freq: 294, at: 0.14, dur: 0.22, gain: 0.09 }); // ré3
  tone(ctx, { freq: 440, at: 0.28, dur: 0.85, gain: 0.11 }); // la3 tenu
  tone(ctx, { freq: 220, at: 0.28, dur: 0.9, gain: 0.05 }); // assise grave
}

/** Semaine parfaite : arpège majeur ascendant, lent et chaleureux. */
function synth_perfectWeekFeedback() {
  vibrate([40, 60, 40, 60, 90]);
  const ctx = ensureCtx();
  if (!ctx) return;
  tone(ctx, { freq: 196, dur: 0.5, gain: 0.07 }); // sol2
  tone(ctx, { freq: 262, at: 0.18, dur: 0.5, gain: 0.085 }); // do3
  tone(ctx, { freq: 330, at: 0.36, dur: 0.55, gain: 0.095 }); // mi3
  tone(ctx, { freq: 392, at: 0.56, dur: 0.9, gain: 0.11 }); // sol3, tenu
  tone(ctx, { freq: 196, at: 0.56, dur: 1.0, gain: 0.05 }); // assise grave
}

// ---------------------------------------------------------------------------
// Extraits Ocular : chargés une fois, au premier toucher de la page.

type Son = "tap" | "nav" | "ouvre" | "envoi" | "succes" | "jour" | "record" | "semaine";

const tampons = new Map<Son, AudioBuffer>();
let chargement = false;

function precharger() {
  if (chargement) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  chargement = true;
  const noms: Son[] = ["tap", "nav", "ouvre", "envoi", "succes", "jour", "record", "semaine"];
  for (const nom of noms) {
    fetch(`/sounds/${nom}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => tampons.set(nom, buf))
      .catch(() => {
        // fichier absent ou illisible : le synthé de secours joue
      });
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", precharger, { once: true, passive: true });
}

/** Joue l'extrait ; renvoie false s'il n'est pas (encore) chargé.
 *  `demiTons` : hauteur, pour une note qui monte d'une validation à la suivante. */
function jouer(nom: Son, volume = 1, demiTons = 0): boolean {
  const ctx = ensureCtx();
  const buf = tampons.get(nom);
  if (!ctx || !buf) {
    precharger();
    return false;
  }
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buf;
  if (demiTons) src.playbackRate.value = 2 ** (demiTons / 12);
  g.gain.value = volume;
  src.connect(g).connect(ctx.destination);
  src.start();
  return true;
}

// Valider plusieurs actions d'affilée monte la gamme : do, ré, mi, sol, la, do.
const GAMME = [0, 2, 4, 7, 9, 12];
const ENCHAINE_MS = 6000;
let rang = 0;
let dernierCheck = 0;

/** Un check (habitude, événement, séance) : ping de piano net, un cran plus
 *  haut à chaque validation enchaînée. */
export function successFeedback() {
  vibrate(18);
  const t = Date.now();
  rang = t - dernierCheck < ENCHAINE_MS ? Math.min(rang + 1, GAMME.length - 1) : 0;
  dernierCheck = t;
  if (!jouer("succes", 0.9, GAMME[rang])) synth_successFeedback();
}

/** Dé-coche, petit toucher : clic de tuile discret. */
export function tapFeedback() {
  vibrate(12);
  if (!jouer("tap", 0.8)) synth_tapFeedback();
}

/** Journée bouclée : accord de do majeur au piano. */
export function dayCompleteFeedback() {
  vibrate([35, 60, 45]);
  if (!jouer("jour", 0.9)) synth_dayCompleteFeedback();
}

/** Record battu : marimba brillant. */
export function recordBeatenFeedback() {
  vibrate([40, 60, 40, 60, 80]);
  if (!jouer("record", 1)) synth_recordBeatenFeedback();
}

/** Semaine parfaite : accord de sol majeur, long et chaleureux. */
export function perfectWeekFeedback() {
  vibrate([40, 60, 40, 60, 90]);
  if (!jouer("semaine", 1)) synth_perfectWeekFeedback();
}

/** Changement d'onglet de la barre du bas. */
export function navFeedback() {
  vibrate(8);
  if (!jouer("nav", 0.8)) synth_tapFeedback();
}

/** Ouverture d'une fenêtre (icône flottante, fiche). */
export function ouvreFeedback() {
  vibrate(10);
  if (!jouer("ouvre", 0.8)) synth_tapFeedback();
}

/** Message envoyé : un souffle qui part. */
export function envoiFeedback() {
  vibrate(14);
  if (!jouer("envoi", 0.8)) synth_successFeedback();
}
