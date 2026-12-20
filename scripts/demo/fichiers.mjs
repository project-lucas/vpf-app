// Le stockage de fichiers de la démo (photos, vocaux, fiches, avatars) : gardé
// en mémoire, avec les VRAIES règles d'accès — la ligne passe par
// storage.objects sous le rôle de l'appelant, donc par les policies des
// migrations, comme sur Supabase.
import { createHmac } from "node:crypto";
import { Refus } from "./rest.mjs";

const PREFIXE = "/storage/v1/object/";
const contenus = new Map(); // "bucket/chemin" → { type, octets }
const signer = (cle, fin) => createHmac("sha256", "demo-fichiers").update(`${cle}:${fin}`).digest("base64url");

const enErreur = (statut, message) => ({ statut, corps: { statusCode: String(statut), error: message, message } });

/** Le fichier d'un envoi : en formulaire (navigateur) ou brut. */
async function fichierRecu(req, octets) {
  const type = String(req.headers["content-type"] ?? "application/octet-stream");
  if (!type.startsWith("multipart/form-data")) return { type, octets };
  const form = await new Response(octets, { headers: { "content-type": type } }).formData();
  for (const v of form.values()) {
    if (typeof v !== "string") return { type: v.type, octets: Buffer.from(await v.arrayBuffer()) };
  }
  throw new Refus(400, "", "fichier absent");
}

function servir(req, cle) {
  const f = contenus.get(cle);
  if (!f) return enErreur(404, "Object not found");
  const entetes = { "content-type": f.type, "accept-ranges": "bytes", "cache-control": "no-store" };
  // les lecteurs audio et vidéo demandent le fichier par morceaux
  const plage = /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range ?? ""));
  if (!plage) return { statut: 200, octets: f.octets, entetes };
  const debut = Number(plage[1]);
  const fin = Math.min(plage[2] ? Number(plage[2]) : Infinity, f.octets.length - 1);
  return {
    statut: 206,
    octets: f.octets.subarray(debut, fin + 1),
    entetes: { ...entetes, "content-range": `bytes ${debut}-${fin}/${f.octets.length}` },
  };
}

/** `enTantQue(fn)` ouvre une transaction sous le rôle de l'appelant. */
export async function stockage(req, url, octets, enTantQue) {
  if (!url.pathname.startsWith(PREFIXE)) return enErreur(404, "non simulé dans la démo");
  const reste = decodeURIComponent(url.pathname.slice(PREFIXE.length));

  if (req.method === "GET") {
    const [genre, ...suite] = reste.split("/");
    const cle = suite.join("/");
    if (genre === "public") {
      const ouvert = await enTantQue((tx) => tx.query(`select 1 from storage.buckets where id = $1 and public`, [suite[0]]), true);
      return ouvert.rows.length ? servir(req, cle) : enErreur(400, "Bucket not found");
    }
    const [sceau, fin] = String(url.searchParams.get("token") ?? "").split(".");
    const valable = genre === "sign" && Number(fin) > Date.now() && sceau === signer(cle, fin);
    return valable ? servir(req, cle) : enErreur(400, "InvalidJWT");
  }

  // plusieurs adresses signées d'un coup
  if (req.method === "POST" && reste.startsWith("sign/")) {
    const bucket = reste.slice(5);
    const { paths = [], expiresIn = 3600 } = JSON.parse(octets.toString());
    const fin = Date.now() + expiresIn * 1000;
    return {
      statut: 200,
      corps: paths.map((path) => {
        const cle = `${bucket}/${path}`;
        return contenus.has(cle)
          ? { path, error: null, signedURL: `/object/sign/${cle}?token=${signer(cle, fin)}.${fin}` }
          : { path, error: "Either the object does not exist or you do not have access to it", signedURL: null };
      }),
    };
  }

  if (req.method === "DELETE") {
    const { prefixes = [] } = JSON.parse(octets.toString());
    const { rows } = await enTantQue((tx) =>
      tx.query(`delete from storage.objects where bucket_id = $1 and name = any($2) returning name`, [reste, prefixes])
    );
    for (const r of rows) contenus.delete(`${reste}/${r.name}`);
    return { statut: 200, corps: rows };
  }

  if (req.method === "POST" || req.method === "PUT") {
    const bucket = reste.slice(0, reste.indexOf("/"));
    const nom = reste.slice(bucket.length + 1);
    const f = await fichierRecu(req, octets);
    const { rows } = await enTantQue((tx) => tx.query(`select * from storage.buckets where id = $1`, [bucket]), true);
    const b = rows[0];
    if (!b) return enErreur(400, "Bucket not found");
    if (b.file_size_limit && f.octets.length > Number(b.file_size_limit)) return enErreur(413, "The object exceeded the maximum allowed size");
    if (b.allowed_mime_types?.length && !b.allowed_mime_types.includes(f.type)) return enErreur(415, `mime type ${f.type} is not supported`);
    if (contenus.has(`${bucket}/${nom}`)) {
      if (String(req.headers["x-upsert"]) !== "true") return enErreur(409, "The resource already exists");
      await enTantQue((tx) => tx.query(`update storage.objects set metadata = '{}' where bucket_id = $1 and name = $2`, [bucket, nom]));
    } else {
      await enTantQue((tx) => tx.query(`insert into storage.objects (bucket_id, name, owner) values ($1, $2, auth.uid())`, [bucket, nom]));
    }
    contenus.set(`${bucket}/${nom}`, f);
    return { statut: 200, corps: { Key: `${bucket}/${nom}`, Id: nom } };
  }
  return enErreur(404, "non simulé dans la démo");
}
