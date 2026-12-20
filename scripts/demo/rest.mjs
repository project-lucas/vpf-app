// Juste assez de PostgREST pour faire tourner l'application sur la base de la
// démo : select imbriqués, filtres, insert / update / delete, upsert, rpc. Les
// requêtes s'exécutent sous le rôle de l'appelant : la RLS s'applique vraiment.

const id = (n) => `"${String(n).replace(/"/g, '""')}"`;
const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

export class Refus extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

/** Les clés étrangères du schéma public : c'est elles qui relient les select imbriqués. */
export async function lireRelations(db) {
  const { rows } = await db.query(`
    select c.conname nom, c.conrelid::regclass::text de, c.confrelid::regclass::text vers,
      (select array_agg(a.attname::text order by x.o) from unnest(c.conkey) with ordinality x(n, o)
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = x.n) cols,
      (select array_agg(a.attname::text order by x.o) from unnest(c.confkey) with ordinality x(n, o)
        join pg_attribute a on a.attrelid = c.confrelid and a.attnum = x.n) cibles,
      exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indisunique and i.indpred is null
        and i.indnatts = cardinality(c.conkey) and i.indkey::int2[] @> c.conkey) unique
    from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace`);
  const { rows: pks } = await db.query(`
    select i.indrelid::regclass::text t, array_agg(a.attname::text) cols from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
    join pg_class k on k.oid = i.indrelid and k.relnamespace = 'public'::regnamespace
    where i.indisprimary group by 1`);
  return { fks: rows, pk: new Map(pks.map((p) => [p.t, p.cols])) };
}

// --- analyse de `select=` ---------------------------------------------------

function decouper(texte) {
  const morceaux = [];
  let profondeur = 0;
  let debut = 0;
  for (let i = 0; i < texte.length; i += 1) {
    if (texte[i] === "(") profondeur += 1;
    if (texte[i] === ")") profondeur -= 1;
    if (texte[i] === "," && profondeur === 0) {
      morceaux.push(texte.slice(debut, i));
      debut = i + 1;
    }
  }
  morceaux.push(texte.slice(debut));
  return morceaux.map((m) => m.trim()).filter(Boolean);
}

function analyserSelect(texte) {
  return decouper(texte || "*").map((m) => {
    const embarque = /^(?:([\w]+):)?([\w]+)((?:!\w+)*)\((.*)\)$/s.exec(m);
    if (embarque) {
      const [, alias, table, indices, dedans] = embarque;
      const liste = indices.split("!").filter(Boolean);
      return {
        alias: alias ?? table,
        table,
        inner: liste.includes("inner"),
        indice: liste.find((x) => x !== "inner" && x !== "left"),
        compte: dedans.trim() === "count",
        enfants: analyserSelect(dedans),
        filtres: [],
      };
    }
    const simple = /^(?:(\w+):)?(\*|\w+)(?:::\w+)?$/.exec(m);
    if (!simple) throw new Refus(400, "PGRST100", `select illisible : ${m}`);
    return { alias: simple[1] ?? simple[2], col: simple[2] };
  });
}

// --- filtres ----------------------------------------------------------------

const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", cs: "@>", cd: "<@", ov: "&&" };

function condition(alias, col, expr) {
  let reste = expr;
  let non = "";
  if (reste.startsWith("not.")) {
    non = "not ";
    reste = reste.slice(4);
  }
  const point = reste.indexOf(".");
  const op = reste.slice(0, point);
  const val = reste.slice(point + 1);
  const c = `${alias}.${id(col)}`;
  if (op === "is") return `${non}(${c} is ${["null", "true", "false"].includes(val) ? val : "null"})`;
  if (op === "in") {
    const vals = [...val.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => lit(m[1] ?? m[2]));
    return vals.length ? `${non}(${c} in (${vals.join(",")}))` : `${non}(false)`;
  }
  if (op === "like" || op === "ilike") return `${non}(${c} ${op} ${lit(val.replace(/\*/g, "%"))})`;
  if (!OPS[op]) throw new Refus(400, "PGRST100", `filtre inconnu : ${op}`);
  return `${non}(${c} ${OPS[op]} ${lit(val)})`;
}

function logique(alias, mot, texte) {
  const parts = decouper(texte.replace(/^\(|\)$/g, "")).map((p) => {
    const groupe = /^(not\.)?(and|or)(\(.*\))$/s.exec(p);
    if (groupe) return `${groupe[1] ? "not " : ""}${logique(alias, groupe[2], groupe[3])}`;
    const point = p.indexOf(".");
    return condition(alias, p.slice(0, point), p.slice(point + 1));
  });
  return `(${parts.join(` ${mot} `)})`;
}

const RESERVES = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

/** Sépare les filtres de la table de ceux d'un select imbriqué (`session.pole`). */
function filtrer(params, alias, arbre) {
  const ou = [];
  for (const [cle, val] of params) {
    if (RESERVES.has(cle)) continue;
    const chemin = cle.split(".");
    if (chemin.length > 1 && cle !== "not.or" && cle !== "not.and") {
      let noeud = { enfants: arbre };
      for (const nom of chemin.slice(0, -1)) {
        noeud = noeud.enfants?.find((n) => n.table && (n.alias === nom || n.table === nom));
        if (!noeud) break;
      }
      const dernier = chemin[chemin.length - 1];
      if (noeud?.filtres && !RESERVES.has(dernier)) noeud.filtres.push([dernier, val]);
      continue;
    }
    ou.push(cle === "or" || cle === "and" ? logique(alias, cle, val) : condition(alias, cle, val));
  }
  return ou;
}

// --- génération du SQL ------------------------------------------------------

function relier(rel, table, noeud) {
  const { fks } = rel;
  const colle = (f) => !noeud.indice || f.nom === noeud.indice || f.cols.includes(noeud.indice);
  const cible = fks.find((f) => f.nom === noeud.table)?.vers ?? noeud.table;
  const aller = fks.find((f) => f.de === table && f.vers === cible && colle(f));
  if (aller) return { cible, unique: true, joint: aller.cols.map((c, i) => [c, aller.cibles[i]]) };
  const retour = fks.find((f) => f.vers === table && f.de === cible && colle(f));
  if (!retour) throw new Refus(400, "PGRST200", `pas de relation entre ${table} et ${noeud.table}`);
  return { cible, unique: retour.unique, joint: retour.cibles.map((c, i) => [c, retour.cols[i]]) };
}

let rang = 0;
/** Une ligne de `table` (alias donné) en JSON ; pousse dans `exige` les !inner. */
function ligneJson(rel, table, alias, arbre, exige) {
  const bouts = [];
  for (const n of arbre) {
    if (n.col === "*") bouts.push(`to_jsonb(${alias})`);
    else if (n.col) bouts.push(`jsonb_build_object(${lit(n.alias)}, ${alias}.${id(n.col)})`);
    else {
      const r = relier(rel, table, n);
      const a = `t${(rang += 1)}`;
      const dedans = [];
      const ou = [
        ...r.joint.map(([ici, la]) => `${a}.${id(la)} = ${alias}.${id(ici)}`),
        ...filtrer(n.filtres, a, n.enfants),
      ];
      if (n.compte) {
        bouts.push(
          `jsonb_build_object(${lit(n.alias)}, (select jsonb_build_array(jsonb_build_object('count', count(*))) from public.${id(r.cible)} ${a} where ${ou.join(" and ")}))`
        );
        continue;
      }
      const j = ligneJson(rel, r.cible, a, n.enfants, dedans);
      const de = `from public.${id(r.cible)} ${a} where ${[...ou, ...dedans].join(" and ")}`;
      if (n.inner) exige.push(`exists (select 1 ${de})`);
      bouts.push(
        `jsonb_build_object(${lit(n.alias)}, ${r.unique ? `(select ${j} ${de} limit 1)` : `(select coalesce(jsonb_agg(${j}), '[]') ${de})`})`
      );
    }
  }
  return bouts.join(" || ") || "'{}'::jsonb";
}

function ordre(params, alias) {
  const o = params.get("order");
  if (!o) return "";
  return ` order by ${o
    .split(",")
    .map((x) => {
      const [c, ...mods] = x.split(".");
      const nulls = mods.includes("nullsfirst") ? " nulls first" : mods.includes("nullslast") ? " nulls last" : "";
      return `${alias}.${id(c)}${mods.includes("desc") ? " desc" : ""}${nulls}`;
    })
    .join(", ")}`;
}

const tableau = (sql) => `select coalesce(jsonb_agg(r.j), '[]')::text as corps, count(*)::int as n from (${sql}) r`;

/**
 * Traduit une requête HTTP en appel à la base. `tx.query` s'exécute déjà sous
 * le rôle de l'appelant. Rend { corps (texte JSON), n, total }.
 */
export async function executer(tx, rel, { methode, table, params, corps, prefere }) {
  const arbre = analyserSelect(params.get("select"));
  const exige = [];
  const rend = prefere.includes("return=representation");
  const compte = prefere.includes("count=exact");

  if (methode === "GET" || methode === "HEAD") {
    const ou = filtrer(params, "t", arbre);
    const j = ligneJson(rel, table, "t", arbre, exige);
    const cond = [...ou, ...exige];
    const de = `from public.${id(table)} t${cond.length ? ` where ${cond.join(" and ")}` : ""}`;
    const total = compte ? (await tx.query(`select count(*)::int n ${de}`)).rows[0].n : null;
    if (methode === "HEAD") return { corps: "", n: 0, total };
    const limite = params.get("limit") ? ` limit ${Number(params.get("limit"))}` : " limit 1000";
    const saut = params.get("offset") ? ` offset ${Number(params.get("offset"))}` : "";
    const { rows } = await tx.query(tableau(`select ${j} j ${de}${ordre(params, "t")}${limite}${saut}`));
    return { ...rows[0], total };
  }

  const retour = params.get("select") && arbre.every((n) => n.col && n.col !== "*")
    ? arbre.map((n) => id(n.col)).join(", ")
    : methode === "POST"
      ? "*"
      : "x.*";
  const finir = async (sql) => {
    if (rend) {
      const j = ligneJson(rel, table, "t", arbre, exige);
      const { rows } = await tx.query(`with w as (${sql} returning ${retour}) ${tableau(`select ${j} j from w t`)}`);
      return { ...rows[0], total: rows[0].n };
    }
    const r = await tx.query(sql);
    return { corps: "", n: r.affectedRows ?? 0, total: r.affectedRows ?? 0 };
  };

  if (methode === "POST") {
    const lignes = Array.isArray(corps) ? corps : [corps];
    if (lignes.length === 0) return { corps: "[]", n: 0, total: 0 };
    const cols = [...new Set(lignes.flatMap((l) => Object.keys(l)))];
    const liste = cols.map(id).join(", ");
    let sql = `insert into public.${id(table)} (${liste}) select ${liste} from jsonb_populate_recordset(null::public.${id(table)}, ${lit(JSON.stringify(lignes))}::jsonb)`;
    const resolution = /resolution=(\S+?)(?:,|$)/.exec(prefere)?.[1];
    if (resolution) {
      const cles = params.get("on_conflict")?.split(",") ?? rel.pk.get(table) ?? [];
      const maj = cols.filter((c) => !cles.includes(c));
      sql += ` on conflict (${cles.map(id).join(", ")}) do ${
        resolution === "ignore-duplicates" || maj.length === 0
          ? "nothing"
          : `update set ${maj.map((c) => `${id(c)} = excluded.${id(c)}`).join(", ")}`
      }`;
    }
    return finir(sql);
  }

  const ou = filtrer(params, "x", arbre);
  if (ou.length === 0) throw new Refus(400, "21000", "filtre obligatoire");
  if (methode === "PATCH") {
    // les valeurs portent un autre nom que les colonnes : sans cela, « returning
    // user_id » ne saurait pas de quelle table on parle
    const cols = Object.keys(corps);
    const maj = cols.map((c) => `${id(c)} = v.${id(`v_${c}`)}`).join(", ");
    const valeurs = cols.map((c) => `${id(c)} as ${id(`v_${c}`)}`).join(", ");
    return finir(
      `update public.${id(table)} x set ${maj} from (select ${valeurs} from jsonb_populate_record(null::public.${id(table)}, ${lit(JSON.stringify(corps))}::jsonb)) v where ${ou.join(" and ")}`
    );
  }
  return finir(`delete from public.${id(table)} x where ${ou.join(" and ")}`);
}

/** Appel d'une fonction SQL : arguments nommés, résultat en JSON. */
export async function appeler(tx, nom, args) {
  const { rows } = await tx.query(
    `select proretset multiple from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`,
    [nom]
  );
  if (rows.length === 0) throw new Refus(404, "PGRST202", `fonction inconnue : ${nom}`);
  const valeur = (v) =>
    Array.isArray(v)
      ? lit(`{${v.map((x) => `"${String(x).replace(/(["\\])/g, "\\$1")}"`).join(",")}}`)
      : v !== null && typeof v === "object"
        ? lit(JSON.stringify(v))
        : lit(v);
  const liste = Object.entries(args ?? {})
    .map(([k, v]) => `${id(k)} => ${valeur(v)}`)
    .join(", ");
  const appel = `public.${id(nom)}(${liste})`;
  const sql = rows[0].multiple
    ? tableau(`select to_jsonb(x) j from ${appel} x`)
    : `select to_jsonb(${appel})::text as corps, 1 as n`;
  const r = (await tx.query(sql)).rows[0];
  return { corps: r.corps ?? "null", n: r.n, total: null };
}
