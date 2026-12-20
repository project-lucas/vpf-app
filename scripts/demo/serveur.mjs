// Un faux Supabase local pour la démo : connexion, base et fichiers (RLS
// comprise), rien d'autre. N'écoute que sur cette machine. Usage : npm run demo
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { ouvrirBase } from "./base.mjs";
import { COMPTES, MOT_DE_PASSE, remplir } from "./donnees.mjs";
import { stockage } from "./fichiers.mjs";
import { appeler, executer, lireRelations, Refus } from "./rest.mjs";

export const PORT = 54399;
const SECRET = "demo-locale-sans-valeur";

const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
export function jeton(claims) {
  const tete = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`;
  return `${tete}.${createHmac("sha256", SECRET).update(tete).digest("base64url")}`;
}
function lire(token) {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  } catch {
    return {};
  }
}
const ROLES = new Set(["anon", "authenticated", "service_role"]);

function session(compte) {
  const maintenant = Math.floor(Date.now() / 1000);
  const user = utilisateur(compte);
  return {
    access_token: jeton({ sub: compte.id, role: "authenticated", aud: "authenticated", email: compte.email, session_id: randomUUID(), aal: "aal1", iat: maintenant, exp: maintenant + 86_400 }),
    token_type: "bearer",
    expires_in: 86_400,
    expires_at: maintenant + 86_400,
    refresh_token: compte.id,
    user,
  };
}
const utilisateur = (c) => ({
  id: c.id, aud: "authenticated", role: "authenticated", email: c.email, email_confirmed_at: "2026-09-01T08:00:00Z",
  app_metadata: { provider: "email" }, user_metadata: {}, identities: [], created_at: "2026-09-01T08:00:00Z",
});

export async function demarrer() {
  console.log("démo : préparation de la base…");
  const db = await ouvrirBase();
  await remplir(db);
  const rel = await lireRelations(db);

  const serveur = createServer((req, res) => {
    const morceaux = [];
    req.on("data", (d) => morceaux.push(d));
    req.on("end", () => void traiter(req, res, Buffer.concat(morceaux)));
  });

  async function traiter(req, res, octets) {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const entetes = {
      "access-control-allow-origin": req.headers.origin ?? "*",
      "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS",
      "access-control-expose-headers": "content-range",
      "content-type": "application/json; charset=utf-8",
    };
    const rendre = (statut, corps, plus = {}) => {
      res.writeHead(statut, { ...entetes, ...plus });
      res.end(corps === undefined ? undefined : typeof corps === "string" ? corps : JSON.stringify(corps));
    };
    if (req.method === "OPTIONS") return rendre(204);
    const claims = lire((req.headers.authorization ?? "").replace(/^Bearer /, ""));

    if (url.pathname.startsWith("/storage/v1/")) {
      const roleFichier = ROLES.has(claims.role) ? claims.role : "anon";
      const enTantQue = (fn, interne = false) =>
        db.transaction(async (tx) => {
          if (interne) return fn(tx);
          await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [claims.sub ?? ""]);
          await tx.exec(`set local role ${roleFichier}`);
          return fn(tx);
        });
      try {
        const r = await stockage(req, url, octets, enTantQue);
        if (!r.octets) return rendre(r.statut, r.corps);
        res.writeHead(r.statut, { ...entetes, ...r.entetes });
        return res.end(r.octets);
      } catch (e) {
        console.log(`démo · fichiers · ${req.method} ${decodeURIComponent(url.pathname)} → ${e.code ?? ""} ${e.message}`);
        return rendre(e.code === "42501" ? 403 : 400, { statusCode: "400", error: e.message, message: e.message });
      }
    }

    const brut = octets.toString();
    if (url.pathname.startsWith("/auth/v1/")) {
      const corps = brut ? JSON.parse(brut) : {};
      if (url.pathname.endsWith("/token")) {
        const compte =
          url.searchParams.get("grant_type") === "refresh_token"
            ? COMPTES.find((c) => c.id === corps.refresh_token)
            : COMPTES.find((c) => c.email === corps.email && corps.password === MOT_DE_PASSE);
        return compte
          ? rendre(200, session(compte))
          : rendre(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      const compte = COMPTES.find((c) => c.id === claims.sub);
      if (url.pathname.endsWith("/user")) return compte ? rendre(200, utilisateur(compte)) : rendre(401, { msg: "no user" });
      if (url.pathname.endsWith("/logout")) return rendre(204);
      return rendre(404, { msg: "non simulé dans la démo" });
    }

    if (!url.pathname.startsWith("/rest/v1/")) return rendre(404, { message: "non simulé dans la démo" });

    const role = ROLES.has(claims.role) ? claims.role : "anon";
    const cible = url.pathname.slice("/rest/v1/".length);
    const prefere = String(req.headers.prefer ?? "");
    const unSeul = String(req.headers.accept ?? "").includes("vnd.pgrst.object");
    try {
      const r = await db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [claims.sub ?? ""]);
        await tx.exec(`set local role ${role}`);
        if (cible.startsWith("rpc/")) {
          return appeler(tx, cible.slice(4), brut ? JSON.parse(brut) : Object.fromEntries(url.searchParams));
        }
        const rendu = await executer(tx, rel, {
          methode: req.method, table: cible, params: url.searchParams, corps: brut ? JSON.parse(brut) : null, prefere,
        });
        if (unSeul && rendu.n !== 1) {
          throw new Refus(406, "PGRST116", "JSON object requested, multiple (or no) rows returned", `The result contains ${rendu.n} rows`);
        }
        return rendu;
      });
      const plus = { "content-range": `${r.n ? `0-${r.n - 1}` : "*"}/${r.total ?? "*"}` };
      if (req.method === "HEAD") return rendre(200, undefined, plus);
      const corps = unSeul ? JSON.stringify(JSON.parse(r.corps)[0]) : r.corps;
      if (!corps) return rendre(req.method === "POST" ? 201 : 204, undefined, plus);
      return rendre(req.method === "POST" && !cible.startsWith("rpc/") ? 201 : 200, corps, plus);
    } catch (e) {
      const statut = e.status ?? (e.code === "42501" ? 403 : e.code === "23505" ? 409 : 400);
      if (!(e instanceof Refus && e.code === "PGRST116")) {
        console.log(`démo · ${role} · ${req.method} ${decodeURIComponent(req.url).slice(0, 260)} → ${e.code ?? ""} ${e.message}`);
      }
      return rendre(statut, { code: e.code ?? "XX000", message: e.message, details: e.details ?? null, hint: null });
    }
  }

  await new Promise((ok, non) => serveur.once("error", non).listen(PORT, "127.0.0.1", ok));
  console.log(`démo : base prête sur http://127.0.0.1:${PORT}`);
  return serveur;
}
