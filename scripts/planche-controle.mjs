/** Planche de contrôle : toutes les illustrations sur blanc et sur navy, en 128 et 32 px.
 *   node scripts/planche-controle.mjs <sortie.png> [nom…] */
import { readdirSync } from "node:fs";
import sharp from "sharp";
const [, , sortie, ...noms] = process.argv;
const liste = (noms.length ? noms : readdirSync("public/jeu").filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)));
const N = 9, C = 130, L = Math.ceil(liste.length / N);
const calques = [];
for (const [i, nom] of liste.entries()) {
  const x = (i % N) * C, y = Math.floor(i / N) * (C + 40);
  const im = sharp(`public/jeu/${nom}.webp`);
  calques.push({ input: await im.clone().resize(120).png().toBuffer(), left: x + 5, top: y + 5 });
  calques.push({ input: await im.clone().resize(32).png().toBuffer(), left: x + 10, top: y + 130 });
  calques.push({ input: { create: { width: 40, height: 40, channels: 4, background: "#0A1230" } }, left: x + 60, top: y + 126 });
  calques.push({ input: await im.clone().resize(32).png().toBuffer(), left: x + 64, top: y + 130 });
}
await sharp({ create: { width: N * C, height: L * (C + 40), channels: 4, background: "#ffd9ec" } }).composite(calques).png().toFile(sortie);
