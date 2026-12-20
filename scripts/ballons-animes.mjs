/**
 * Les ballons de la série, animés (Google Flow, 20/12/2026).
 *
 *   node scripts/ballons-animes.mjs               → toutes les vidéos présentes
 *   node scripts/ballons-animes.mjs ballon-7      → seulement celle-là
 *
 * assets-sources/flow/ballons/<nom>.mp4 : vidéo de 3 s sur fond blanc, faite
 * avec la MÊME image au début et à la fin (assets-sources/flow/ballons/<nom>.png),
 * donc une boucle sans saut.
 *   → public/jeu/anime/<nom>.webp        256 px, fond transparent (série, fête)
 *   → public/jeu/anime/<nom>-mini.webp    96 px (barre du haut, affichée partout)
 *
 * Toutes les images d'une boucle sont recadrées sur la même boîte : sans cela
 * le ballon sauterait à chaque flamme. Même recette que la flamme de Studuel.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { detourer } from "./lib/detourer.mjs";

const SRC = "assets-sources/flow/ballons";
const DEST = "public/jeu/anime";
const IPS = 15;
const TAILLES = [
  { suffixe: "", cote: 256, qualite: 50 },
  { suffixe: "-mini", cote: 88, qualite: 45 },
];
/**
 * Ce que chaque boucle a de particulier (images numérotées à 15 i/s, vidéo en
 * 1280 × 720).
 *  - `de` : première image gardée ; `sauter` : images ratées. Le modèle fond
 *    parfois une flamme dans une autre, ces images-là sont des fantômes.
 *  - `proteger` : le disque du ballon, dont les reflets sont blancs.
 *  - `poches` : les blancs enfermés hors du ballon sont du vide.
 *  - `halo` : la lueur se fond dans le vide au lieu d'être coupée net.
 *  - `fermer` : le nuage a un contour interrompu, le fond ne doit pas y entrer.
 *  - `boite` : cadrage imposé ; ce qui dépasse s'efface sur les côtés.
 *  - `seul` : ne garder que le ballon (poussières au sol).
 */
const REGLAGES = {
  "ballon-0": { fermer: 9 },
  "ballon-1": { seul: true, sauter: [17] },
  "ballon-3": { boite: { x: 450, y: 100, cote: 516, fondu: 80 } },
  "ballon-7": { de: 16, poches: true, proteger: { x: 597, y: 432, r: 131 } },
  "ballon-14": { halo: 22, proteger: { x: 617, y: 424, r: 127 } },
  "ballon-30": { poches: true, sauter: [32, 33, 34, 35, 36, 37], proteger: { x: 605, y: 431, r: 150 } },
  "ballon-100": { poches: true, proteger: { x: 642, y: 431, r: 120 } },
};
mkdirSync(DEST, { recursive: true });

const voulus = process.argv.slice(2);
const noms = readdirSync(SRC)
  .filter((f) => f.endsWith(".mp4"))
  .map((f) => path.parse(f).name)
  .filter((n) => !voulus.length || voulus.includes(n));

/** Retire les poussières : toute tache sous 0,03 % de l'image (ou tout sauf la plus grande). */
function depoussierer(px, w, h, seul) {
  const zones = [];
  const vu = new Uint8Array(w * h);
  const min = w * h * 0.0003;
  for (let s = 0; s < w * h; s++) {
    if (vu[s] || px[s * 4 + 3] < 8) continue;
    const zone = [s];
    vu[s] = 1;
    for (let i = 0; i < zone.length; i++) {
      const p = zone[i];
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= w * h || vu[q] || px[q * 4 + 3] < 8) continue;
        vu[q] = 1;
        zone.push(q);
      }
    }
    zones.push(zone);
  }
  const grande = Math.max(...zones.map((z) => z.length));
  for (const z of zones) if (z.length < (seul ? grande : min)) for (const p of z) px[p * 4 + 3] = 0;
}

/**
 * Fond la lueur : près du vide, un pixel clair devient une couleur vive à
 * moitié transparente (« couleur vers alpha » sur fond blanc).
 */
function fondreHalo(px, src, w, h, portee, { x: bx, y: by, r }) {
  const dist = new Uint8Array(w * h).fill(255);
  let front = [];
  for (let p = 0; p < w * h; p++) if (px[p * 4 + 3] === 0) (dist[p] = 0), front.push(p);
  for (let d = 1; d <= portee; d++) {
    const suite = [];
    for (const p of front)
      for (const q of [p % w ? p - 1 : -1, (p + 1) % w ? p + 1 : -1, p - w, p + w])
        if (q >= 0 && q < w * h && dist[q] === 255) (dist[q] = d), suite.push(q);
    front = suite;
  }
  for (let p = 0; p < w * h; p++) {
    if (dist[p] === 0 || dist[p] > portee) continue;
    const x = p % w;
    const y = (p - x) / w;
    if ((x - bx) ** 2 + (y - by) ** 2 < r * r) continue;
    const i = p * 4;
    const brut = (255 - Math.min(src[i], src[i + 1], src[i + 2])) / 255;
    const a = Math.min(1, Math.max(brut * 1.12, (dist[p] / portee) ** 2));
    for (let c = 0; c < 3; c++) px[i + c] = a < 0.02 ? 255 : Math.max(0, Math.min(255, 255 - (255 - src[i + c]) / a));
    px[i + 3] = Math.round(a * 255);
  }
}

for (const nom of noms) {
  const r = REGLAGES[nom] ?? {};
  const tmp = mkdtempSync(path.join(tmpdir(), "ballon-"));
  execFileSync("ffmpeg", ["-loglevel", "error", "-i", `${SRC}/${nom}.mp4`, "-vf", `fps=${IPS}`, `${tmp}/%04d.png`]);
  // la dernière image répète la première : on la laisse tomber
  const fichiers = readdirSync(tmp).filter((f) => f.endsWith(".png")).sort().slice(0, -1)
    .filter((_, i) => i >= (r.de ?? 0) && !r.sauter?.includes(i));

  const images = [];
  let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
  for (const f of fichiers) {
    const { data, info } = await sharp(path.join(tmp, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;
    const px = await detourer(data, w, h, {
      blanc: r.halo ? 244 : 232,
      ecart: r.halo ? 10 : 16,
      vider: !!r.poches,
      pochesMax: 0,
      proteger: r.proteger ?? null,
      fermer: r.fermer ?? 0,
    });
    depoussierer(px, w, h, r.seul);
    if (r.boite) {
      // les éclaboussures sortent du cadre : elles s'estompent avant le bord
      const { x: bx, cote, fondu } = r.boite;
      for (let p = 0; p < w * h; p++) {
        const x = p % w;
        const bord = Math.min(x - bx, bx + cote - x) / fondu;
        if (bord < 1) px[p * 4 + 3] = Math.round(px[p * 4 + 3] * Math.max(0, bord));
      }
    }
    if (r.halo) fondreHalo(px, data, w, h, r.halo, r.proteger);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (px[(y * w + x) * 4 + 3] > 40) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    images.push({ px, w, h });
  }
  if (r.boite) {
    x0 = r.boite.x;
    y0 = r.boite.y;
    x1 = x0 + r.boite.cote - 1;
    y1 = y0 + r.boite.cote - 1;
  }
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;

  for (const { suffixe, cote, qualite } of TAILLES) {
    const propres = mkdtempSync(path.join(tmpdir(), "ballon-ok-"));
    const utile = Math.round(cote * 0.96);
    const ech = utile / Math.max(bw, bh);
    const tw = Math.round(bw * ech);
    const th = Math.round(bh * ech);
    let i = 0;
    for (const { px, w, h } of images) {
      const dessin = await sharp(px, { raw: { width: w, height: h, channels: 4 } })
        .extract({ left: x0, top: y0, width: bw, height: bh })
        .resize(tw, th, { kernel: "lanczos3" })
        .png()
        .toBuffer();
      await sharp({ create: { width: cote, height: cote, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: dessin, left: (cote - tw) >> 1, top: (cote - th) >> 1 }])
        .png()
        .toFile(`${propres}/${String(++i).padStart(4, "0")}.png`);
    }
    const sortie = `${DEST}/${nom}${suffixe}.webp`;
    execFileSync("ffmpeg", [
      "-loglevel", "error", "-y", "-framerate", String(IPS), "-i", `${propres}/%04d.png`,
      "-c:v", "libwebp_anim", "-lossless", "0", "-q:v", String(qualite), "-compression_level", "6",
      "-loop", "0", "-pix_fmt", "yuva420p", sortie,
    ]);
    if (!existsSync(sortie)) throw new Error(`${sortie} manque`);
    console.log(`${sortie} : ${i} images, ${Math.round(statSync(sortie).size / 1024)} Ko`);
    rmSync(propres, { recursive: true, force: true });
  }
  rmSync(tmp, { recursive: true, force: true });
}
