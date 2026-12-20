// Détoure l'emblème VPF : le blanc du FOND devient transparent (remplissage
// depuis les bords), le blanc des plumes et des lettres reste.
// node scripts/embleme.mjs → public/jeu/embleme.webp
import sharp from "sharp";

const { data, info } = await sharp("public/vpf-embleme-v2.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: l, height: h } = info;
const clair = (p) => Math.min(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
const fond = new Uint8Array(l * h);
const pile = [];
const pousser = (x, y) => {
  if (x < 0 || y < 0 || x >= l || y >= h) return;
  const p = y * l + x;
  if (!fond[p] && clair(p) > 238) {
    fond[p] = 1;
    pile.push(p);
  }
};
for (let x = 0; x < l; x++) (pousser(x, 0), pousser(x, h - 1));
for (let y = 0; y < h; y++) (pousser(0, y), pousser(l - 1, y));
while (pile.length) {
  const p = pile.pop();
  const x = p % l;
  const y = (p - x) / l;
  pousser(x + 1, y), pousser(x - 1, y), pousser(x, y + 1), pousser(x, y - 1);
}
// la lisière : un pixel clair collé au fond devient à moitié transparent, et
// on lui retire le blanc mélangé (sinon un liseré blanc reste sur le navy)
for (let p = 0; p < l * h; p++) {
  if (fond[p]) {
    data[p * 4 + 3] = 0;
    continue;
  }
  const x = p % l;
  const voisin =
    (x > 0 && fond[p - 1]) || (x < l - 1 && fond[p + 1]) || (p >= l && fond[p - l]) || (p < l * (h - 1) && fond[p + l]);
  if (!voisin) continue;
  const alpha = Math.max(0.15, Math.min(1, (255 - clair(p)) / 200));
  for (let c = 0; c < 3; c++) data[p * 4 + c] = Math.max(0, Math.round((data[p * 4 + c] - 255 * (1 - alpha)) / alpha));
  data[p * 4 + 3] = Math.round(alpha * 255);
}
await sharp(data, { raw: { width: l, height: h, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile("public/jeu/embleme.webp");
console.log("public/jeu/embleme.webp", l, h);
