/**
 * Illustrations du côté joueur (Google Flow, 20/12/2026).
 *
 *   node scripts/icones-jeu.mjs            → toutes les planches présentes
 *   node scripts/icones-jeu.mjs p3 p4      → seulement celles-là
 *
 * assets-sources/flow/planches/<id>.jpg (planche 3×3 sur fond blanc, 2048 px)
 *   → public/jeu/<nom>.webp, 256 px, FOND TRANSPARENT, sans carré derrière.
 *
 * Le fond est vidé en partant des bords et s'arrête au contour navy qui cerne
 * chaque dessin : les blancs du dessin (papier, filet, maillot) restent. Un
 * blanc ENFERMÉ qui est en réalité du vide (les anses d'un trophée) se déclare
 * dans VIDER. Le liseré blanc laissé par le JPEG est « démélangé » : on
 * retrouve la couleur du trait et on rend le pixel transparent au prorata.
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { PLANCHES, VIDER } from "../assets-sources/flow/planches.mjs";

const SRC = "assets-sources/flow/planches";
const DEST = "public/jeu";
const COTE = 256;
const MARGE = 6;
const BLANC = 238; // au-dessus, un pixel neutre est du fond

mkdirSync(DEST, { recursive: true });

/** Milieu de la plus proche bande vide du tiers visé. */
function coupes(profil, n, parts) {
  const res = [];
  for (let k = 1; k < parts; k++) {
    const cible = (k * n) / parts;
    let meilleur = null;
    for (let i = 0; i < n; i++) {
      if (profil[i] > 0) continue;
      let j = i;
      while (j < n && profil[j] === 0) j++;
      const milieu = (i + j) >> 1;
      if (j - i >= 6 && (meilleur === null || Math.abs(milieu - cible) < Math.abs(meilleur - cible)))
        meilleur = milieu;
      i = j;
    }
    res.push(Math.round(meilleur ?? cible));
  }
  return [0, ...res, n];
}

async function detourer(brut, w, h, { vider = false } = {}) {
  const px = Buffer.from(brut); // RGBA
  const estFond = (p) => {
    const i = p * 4;
    const mn = Math.min(px[i], px[i + 1], px[i + 2]);
    const mx = Math.max(px[i], px[i + 1], px[i + 2]);
    return mn >= BLANC && mx - mn <= 14;
  };
  const vu = new Uint8Array(w * h);
  const remplir = (graines) => {
    const pile = graines.filter((p) => !vu[p] && estFond(p));
    pile.forEach((p) => (vu[p] = 1));
    const zone = [...pile];
    while (pile.length) {
      const p = pile.pop();
      const x = p % w;
      const y = (p - x) / w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!vu[q] && estFond(q)) {
          vu[q] = 1;
          pile.push(q);
          zone.push(q);
        }
      }
    }
    return zone;
  };
  const bord = [];
  for (let x = 0; x < w; x++) bord.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) bord.push(y * w, y * w + w - 1);
  remplir(bord);

  if (vider) {
    // blancs enfermés : seules les grandes poches sont du vide
    for (let p = 0; p < w * h; p++) {
      if (vu[p] || !estFond(p)) continue;
      const zone = remplir([p]);
      if (zone.length < w * h * 0.004) zone.forEach((q) => (vu[q] = 2));
    }
  }

  // distance au fond, jusqu'à 4 px : c'est là que vit le liseré du JPEG
  const R = 4;
  const dist = new Uint8Array(w * h).fill(255);
  let front = [];
  for (let p = 0; p < w * h; p++)
    if (vu[p] === 1) {
      dist[p] = 0;
      front.push(p);
    }
  for (let d = 1; d <= R; d++) {
    const suite = [];
    for (const p of front) {
      const x = p % w;
      const y = (p - x) / w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (dist[q] === 255) {
          dist[q] = d;
          suite.push(q);
        }
      }
    }
    front = suite;
  }

  const src = Buffer.from(px);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (dist[p] === 0) {
      px[i + 3] = 0;
      continue;
    }
    if (dist[p] > R) continue;
    // couleur pleine du trait : le pixel le plus foncé du voisinage
    const x = p % w;
    const y = (p - x) / w;
    let f = i;
    let som = 766;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = (ny * w + nx) * 4;
        const s = src[j] + src[j + 1] + src[j + 2];
        if (s < som) {
          som = s;
          f = j;
        }
      }
    let num = 0;
    let den = 0;
    for (let c = 0; c < 3; c++) {
      num += (255 - src[i + c]) * (255 - src[f + c]);
      den += (255 - src[f + c]) ** 2;
    }
    const a = den ? Math.min(1, Math.max(0, num / den)) : 1;
    if (a < 0.97) {
      px[i] = src[f];
      px[i + 1] = src[f + 1];
      px[i + 2] = src[f + 2];
      px[i + 3] = Math.round(a * 255);
    }
  }
  return px;
}

const voulues = process.argv.slice(2);
const presentes = readdirSync(SRC).map((f) => path.parse(f).name);
let total = 0;

for (const [id, planche] of Object.entries(PLANCHES)) {
  if (voulues.length && !voulues.includes(id)) continue;
  if (!presentes.includes(id)) continue;
  const fichier = ["jpg", "png", "webp"].map((e) => `${SRC}/${id}.${e}`).find(existsSync);
  const { noms, colonnes = 3 } = planche;
  const lignes = Math.ceil(noms.length / colonnes);
  const { data, info } = await sharp(fichier).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const encre = (x, y) => Math.min(data[(y * W + x) * 4], data[(y * W + x) * 4 + 1], data[(y * W + x) * 4 + 2]) < 225;
  const profX = new Float64Array(W);
  const profY = new Float64Array(H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (encre(x, y)) {
        profX[x]++;
        profY[y]++;
      }
  // quelques points de poussière JPEG ne doivent pas boucher une bande vide
  for (let x = 0; x < W; x++) if (profX[x] <= 2) profX[x] = 0;
  for (let y = 0; y < H; y++) if (profY[y] <= 2) profY[y] = 0;
  const xs = coupes(profX, W, colonnes);
  const ys = coupes(profY, H, lignes);

  for (let k = 0; k < noms.length; k++) {
    const nom = noms[k];
    if (!nom) continue;
    const c = k % colonnes;
    const l = Math.floor(k / colonnes);
    const w = xs[c + 1] - xs[c];
    const h = ys[l + 1] - ys[l];
    const cellule = await sharp(data, { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: xs[c], top: ys[l], width: w, height: h })
      .raw()
      .toBuffer();
    const net = await detourer(cellule, w, h, { vider: VIDER.includes(nom) });
    // la boîte du dessin (alpha franc), puis toile carrée commune
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (net[(y * w + x) * 4 + 3] > 40) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const utile = COTE - 2 * MARGE;
    const ech = utile / Math.max(bw, bh);
    const tw = Math.max(1, Math.round(bw * ech));
    const th = Math.max(1, Math.round(bh * ech));
    const dessin = await sharp(net, { raw: { width: w, height: h, channels: 4 } })
      .extract({ left: x0, top: y0, width: bw, height: bh })
      .resize(tw, th, { kernel: "lanczos3" })
      .png()
      .toBuffer();
    const left = Math.round((COTE - tw) / 2);
    const top = Math.round((COTE - th) / 2);
    await sharp({ create: { width: COTE, height: COTE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: dessin, left, top }])
      .webp({ quality: 88, alphaQuality: 95, effort: 6 })
      .toFile(`${DEST}/${nom}.webp`);
    total++;
  }
  console.log(`${id} : ${noms.filter(Boolean).join(", ")}`);
}
console.log(`${total} illustration(s) → ${DEST}`);
