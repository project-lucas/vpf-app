/**
 * Détourage d'un dessin sur fond blanc, partagé par les icônes (`icones-jeu`)
 * et les ballons animés (`ballons-animes`). Le fond est vidé depuis les bords,
 * puis le liseré blanc du JPEG / de la vidéo est « démélangé ».
 */
const BLANC = 238; // au-dessus, un pixel neutre est du fond

/**
 * `brut` : RGBA. `vider` : les blancs enfermés sont du vide, pas du papier.
 * `proteger` {x, y, r} : un disque jamais vidé (le ballon, dont les reflets
 * sont blancs). `fermer` : le fond ne passe pas par une brèche de moins de
 * 2 × `fermer` pixels (un nuage blanc au contour interrompu).
 */
export async function detourer(brut, w, h, { vider = false, blanc = BLANC, ecart = 14, pochesMax = 0.004, proteger = null, fermer = 0 } = {}) {
  const px = Buffer.from(brut); // RGBA
  const estFond = (p) => {
    if (proteger) {
      const x = p % w;
      const y = (p - x) / w;
      if ((x - proteger.x) ** 2 + (y - proteger.y) ** 2 < proteger.r ** 2) return false;
    }
    const i = p * 4;
    const mn = Math.min(px[i], px[i + 1], px[i + 2]);
    const mx = Math.max(px[i], px[i + 1], px[i + 2]);
    return mn >= blanc && mx - mn <= ecart;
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
  /** Remplissage à gros trait : on avance là où tout un carré est du fond. */
  function remplirSansBreche(graines) {
    const cumul = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++)
      for (let x = 0, l = 0; x < w; x++) {
        l += estFond(y * w + x) ? 0 : 1;
        cumul[(y + 1) * (w + 1) + x + 1] = cumul[y * (w + 1) + x + 1] + l;
      }
    const large = (p) => {
      const x = p % w;
      const y = (p - x) / w;
      const a = Math.max(0, x - fermer), b = Math.min(w, x + fermer + 1);
      const c = Math.max(0, y - fermer), d = Math.min(h, y + fermer + 1);
      return cumul[d * (w + 1) + b] - cumul[c * (w + 1) + b] - cumul[d * (w + 1) + a] + cumul[c * (w + 1) + a] === 0;
    };
    let front = graines.filter((p) => !vu[p] && large(p));
    front.forEach((p) => (vu[p] = 1));
    const zone = [...front];
    const voisins = (p) => [p % w ? p - 1 : -1, (p + 1) % w ? p + 1 : -1, p - w, p + w].filter((q) => q >= 0 && q < w * h && !vu[q]);
    for (let i = 0; i < zone.length; i++)
      for (const q of voisins(zone[i]))
        if (large(q)) {
          vu[q] = 1;
          zone.push(q);
        }
    // puis on regagne le bord du dessin, sans aller plus loin que le trait
    front = zone;
    for (let k = 0; k < fermer + 3; k++) {
      const suite = [];
      for (const p of front)
        for (const q of voisins(p))
          if (estFond(q)) {
            vu[q] = 1;
            suite.push(q);
          }
      front = suite;
    }
  }
  const bord = [];
  for (let x = 0; x < w; x++) bord.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) bord.push(y * w, y * w + w - 1);
  if (fermer) remplirSansBreche(bord);
  else remplir(bord);

  if (vider) {
    // blancs enfermés : seules les grandes poches sont du vide
    for (let p = 0; p < w * h; p++) {
      if (vu[p] || !estFond(p)) continue;
      const zone = remplir([p]);
      if (zone.length < w * h * pochesMax) zone.forEach((q) => (vu[q] = 2));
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
