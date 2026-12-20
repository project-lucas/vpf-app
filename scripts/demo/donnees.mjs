// Des joueurs inventés, avec trois mois de vie derrière eux. Aucun nom ni
// chiffre réel : la démo peut se montrer à n'importe qui.
import { challengesParDefaut } from "../../src/lib/jeu/catalogue-challenges.ts";
import { SESSION_PROFILES } from "../../src/lib/session-profiles.ts";

export const MOT_DE_PASSE = "demo-vpf";
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const COMPTES = [
  { id: uid(1), email: "joueur@demo.test", role: "player", prenom: "Noah", nom: "Diallo" },
  { id: uid(2), email: "coach@demo.test", role: "admin", prenom: "Maxime", nom: "Renard" },
  { id: uid(3), email: "technique@demo.test", role: "coach", prenom: "Karim", nom: "Belaïd" },
  { id: uid(4), email: "physique@demo.test", role: "coach", prenom: "David", nom: "Costa" },
  { id: uid(5), email: "parent@demo.test", role: "parent", prenom: "Awa", nom: "Diallo" },
  { id: uid(11), email: "j1@demo.test", role: "player", prenom: "Sacha", nom: "Morel" },
  { id: uid(12), email: "j2@demo.test", role: "player", prenom: "Inès", nom: "Kaya" },
  { id: uid(13), email: "j3@demo.test", role: "player", prenom: "Théo", nom: "Lambert" },
  { id: uid(14), email: "j4@demo.test", role: "player", prenom: "Moussa", nom: "Traoré" },
  { id: uid(15), email: "nouveau@demo.test", role: "player", prenom: "Lina", nom: "Perrin" },
  { id: uid(16), email: "inscription@demo.test", role: "player", prenom: "", nom: "" },
];
const [NOAH, ADMIN, TECH, PHYS, PARENT, SACHA, INES, THEO, MOUSSA, LINA, ARRIVANT] = COMPTES.map((c) => c.id);

// --- dates (Paris) et hasard reproductible -----------------------------------
const AUJ = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const jourIso = (d) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const lundi = (d) => plus(d, 1 - jourIso(d));
const a = (d, h) => `${d}T${h}:00Z`;
let graine = 77;
const alea = () => {
  graine = (graine * 1103515245 + 12345) % 2147483648;
  return graine / 2147483648;
};
const entre = (x, y) => x + Math.floor(alea() * (y - x + 1));

const SEMAINE_TYPE = [
  // [jours, heure, type, durée]
  [[1, 2, 3, 4, 5, 6, 7], "07:30", "petit_dejeuner", 15],
  [[1, 3, 5], "16:45", "revision_scolaire", 45],
  [[2, 4], "18:30", "entrainement_club", 90],
  [[3], "14:30", "training_basket", 60],
  [[1, 5], "18:00", "prep_physique", 45],
  [[6], "15:00", "match", 90],
  [[7], "10:30", "mobilite", 20],
  [[1, 2, 3, 4, 5], "22:00", "dormir", 5],
];

export async function remplir(db) {
  const ins = async (table, lignes) => {
    if (lignes.length === 0) return;
    const cols = [...new Set(lignes.flatMap((l) => Object.keys(l)))];
    const liste = cols.map((c) => `"${c}"`).join(", ");
    await db.query(
      `insert into public."${table}" (${liste}) select ${liste} from jsonb_populate_recordset(null::public."${table}", $1::jsonb)`,
      [JSON.stringify(lignes)]
    ).catch((e) => {
      throw new Error(`démo, table ${table} : ${e.message} ${e.detail ?? ""}`);
    });
  };

  for (const c of COMPTES) await db.query("insert into auth.users (id, email) values ($1, $2)", [c.id, c.email]);
  await ins("profiles", COMPTES.map((c) => ({ id: c.id, role: c.role, first_name: c.prenom, last_name: c.nom, whatsapp_number: "", notifications_enabled: true })));
  const groupe = uid(90);
  await ins("groups", [{ id: groupe, name: "Groupe Nord", position: 1, created_at: a(plus(AUJ, -90), "08:00") }]);
  await ins("group_staff", [
    { group_id: groupe, profile_id: TECH, role: "technique", created_at: a(plus(AUJ, -90), "08:00") },
    { group_id: groupe, profile_id: PHYS, role: "physique", created_at: a(plus(AUJ, -90), "08:00") },
  ]);
  const joueur = (id, position, category, club, level, plusDe = {}) => ({
    id, coach_id: ADMIN, position, category, club, level, season_goal: "", status: "active", onboarding_completed: true,
    availability: "available", offer: "formation", group_id: groupe, created_at: a(plus(AUJ, -84), "08:00"), upsells: [], ...plusDe,
  });
  await ins("players", [
    joueur(NOAH, "Meneur", "U17", "AS Meaux Basket", "R2", { season_goal: "Devenir titulaire en région et shooter à 40 % derrière l'arc." }),
    joueur(SACHA, "Arrière", "U18", "Chelles Basket", "R1"),
    joueur(INES, "Ailier", "U17", "Torcy Basket", "N3"),
    joueur(THEO, "Pivot", "U18", "Melun Basket", "D1", { offer: "perf" }),
    joueur(MOUSSA, "Ailier fort", "U15", "Coulommiers", "D2"),
    joueur(LINA, "Meneur", "U15", "Provins Basket", "D1", { created_at: a(plus(AUJ, -2), "08:00"), club: "Provins Basket", integration_start: plus(lundi(AUJ), -7) }),
    joueur(ARRIVANT, "", "U15", "", null, { created_at: a(AUJ, "08:00"), onboarding_completed: false }),
  ]);
  await ins("parent_links", [{ parent_id: PARENT, player_id: NOAH, created_at: a(plus(AUJ, -80), "08:00") }]);

  // --- semaine type et pointages ---------------------------------------------
  const prevus = [];
  let n = 1000;
  for (const [jours, heure, type, duree] of SEMAINE_TYPE) {
    for (const j of jours) prevus.push({ id: uid((n += 1)), player_id: NOAH, event_type: type, weekday: j, event_time: heure, duration_minutes: duree, custom_name: "", custom_icon: "", custom_color: "", created_at: a(plus(AUJ, -84), "08:00") });
  }
  prevus.push({ id: uid((n += 1)), player_id: NOAH, event_type: "autre", weekday: 7, event_time: "17:00", duration_minutes: 30, custom_name: "Piano", custom_icon: "", custom_color: "", created_at: a(plus(AUJ, -84), "08:00") });
  await ins("planned_events", prevus);
  for (const [k, id] of [SACHA, INES, THEO, MOUSSA].entries()) {
    await ins("planned_events", prevus.slice(0, 18).map((p, i) => ({ ...p, id: uid(2000 + k * 100 + i), player_id: id })));
  }

  const pointages = [];
  const bilansSemaine = new Map();
  for (let d = 77; d >= 0; d -= 1) {
    const date = plus(AUJ, -d);
    const sem = lundi(date);
    // régulier depuis onze jours, avec un trou juste avant : série en cours de 11
    const forme = d > 45 ? 0.55 : d > 12 ? 0.75 : d === 12 ? 0 : 0.92;
    const duJour = prevus.filter((p) => p.weekday === jourIso(date));
    for (const [i, p] of duJour.entries()) {
      const s = bilansSemaine.get(sem) ?? { prevu: 0, fait: 0 };
      s.prevu += 1;
      bilansSemaine.set(sem, s);
      // aujourd'hui : une seule action déjà cochée, le reste attend
      const fait = d === 0 ? i === 0 : forme > 0 && (i === 0 || alea() < forme);
      // les oublis des jours passés : le cron de nuit les écrit aussi
      if (!fait && d === 0) continue;
      if (fait) s.fait += 1;
      pointages.push({
        player_id: NOAH, planned_event_id: p.id, week_start: sem, event_type: p.event_type, weekday: p.weekday, event_time: p.event_time,
        status: fait ? "done" : "not_done", comment: "", auto_filled: !fait, duration_minutes: p.duration_minutes, custom_name: p.custom_name, custom_icon: "", custom_color: "",
        created_at: a(date, "18:00"), updated_at: a(date, "18:00"),
      });
    }
  }
  await ins("event_completions", pointages);
  await ins("weekly_summaries", [...bilansSemaine].filter(([s]) => s < lundi(AUJ)).map(([s, b]) => ({ id: uid((n += 1)), player_id: NOAH, week_start: s, planned_count: b.prevu, done_count: b.fait, created_at: a(plus(s, 7), "01:00") })));
  await ins("weekly_reviews", [...bilansSemaine.keys()].map((s, i, l) => ({
    id: uid((n += 1)), player_id: NOAH, week_start: s, went_well: "Bonne semaine au tir, j'ai tenu mes révisions.", to_improve: "Me coucher plus tôt le jeudi.",
    health_status: "ok", health_note: "", created_at: a(plus(s, 6), "19:00"), updated_at: a(plus(s, 6), "19:00"),
    ...(i === l.length - 2 ? { coach_reply: "Très bonne semaine Noah. On garde ce rythme, et jeudi tu poses le téléphone à 22 h.", coach_reply_at: a(plus(AUJ, -5), "09:12") } : { coach_reply: "", coach_reply_at: null }),
  })));

  // --- programme --------------------------------------------------------------
  const CATEGORIES = { basket: "Cœur de séance", physique: "Haut du corps", routine: "Routine" };
  const { rows: cats } = await db.query(`select pg_get_constraintdef(oid) d from pg_constraint where conrelid = 'public.library_sessions'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%categories%'`);
  const permises = (pole) => [...(new RegExp(`'${pole}'::session_pole.*?ARRAY\\[(.*?)\\]`, "s").exec(cats[0]?.d ?? "")?.[1] ?? "").matchAll(/'((?:[^']|'')*)'::text/g)].map((m) => m[1].replace(/''/g, "'"));
  const catalogue = Object.entries(SESSION_PROFILES);
  await ins("library_sessions", catalogue.map(([id, s], i) => ({
    id, name: s.name, pole: s.pole, youtube_url: i % 3 === 0 ? "https://www.youtube.com/watch?v=aqz-KE-bpKQ" : "", video_url: "", sheet_url: "",
    duration_minutes: s.pole === "routine" ? 15 : s.pole === "physique" ? 45 : 30, equipment: s.pole === "basket" ? "Ballon, panier" : "Tapis",
    created_at: a(plus(AUJ, -80), "08:00"), updated_at: a(plus(AUJ, -80), "08:00"), positions: [], subtitle: "", intro: "",
    categories: [permises(s.pole)[s.pole === "basket" ? 1 : 0] ?? CATEGORIES[s.pole]],
    exercises: [
      { order: 1, title: "Échauffement", durationMinutes: 5, tag: "Activation", description: "Mobilité des chevilles et des hanches, puis deux séries de montées de genoux." },
      { order: 2, title: "Bloc principal", durationMinutes: 15, tag: null, description: "Trois séries, une minute de repos entre chaque. Garde la qualité du geste avant la vitesse." },
      { order: 3, title: "Retour au calme", durationMinutes: 5, tag: null, description: "Respiration et étirements doux." },
    ],
    challenge: s.pole === "basket" && i % 2 === 0 ? { durationMinutes: 5, title: "Série parfaite", description: "Dix tentatives, compte les réussies.", maxScore: 10, scoreUnit: "réussis", objective: "8" } : null,
  })));
  const parPole = (pole) => catalogue.filter(([, s]) => s.pole === pole).map(([id]) => id);
  const [basket, physique, routine] = [parPole("basket"), parPole("physique"), parPole("routine")];
  const jourJ = jourIso(AUJ);
  const affectations = [];
  const faites = [];
  const affecter = (session, jour, faitLe, retire) => {
    const id = uid((n += 1));
    affectations.push({ id, session_id: session, player_id: NOAH, assigned_by: ADMIN, order_index: affectations.length, weekday: jour, created_at: a(plus(AUJ, -40), "08:00"), removed_at: retire ?? null });
    if (faitLe) faites.push({ id: uid((n += 1)), assignment_id: id, player_id: NOAH, status: "done", comment: "", created_at: a(faitLe, "17:00"), updated_at: a(faitLe, "17:00"), challenge_score: null });
  };
  // l'historique : des séances des semaines passées, retirées du programme depuis
  for (let i = 0; i < 22; i += 1) {
    const liste = [basket, physique, routine][i % 3];
    const d = plus(AUJ, -(4 + i * 2));
    affecter(liste[i % liste.length], jourIso(d), d, a(plus(d, 2), "08:00"));
  }
  affecter(basket[1], jourJ);
  affecter(routine[0] ?? physique[0], jourJ);
  affecter(physique[2], (jourJ % 7) + 1);
  affecter(basket[10], ((jourJ + 1) % 7) + 1);
  affecter(basket[4], ((jourJ + 4) % 7) + 1, plus(AUJ, -2));
  await ins("session_assignments", affectations);
  await ins("session_completions", faites);

  // --- matchs -----------------------------------------------------------------
  const match = (id, joueurId, d, f, deux, loin, trois, adverse, titulaire = true) => ({
    id: uid(id), player_id: joueurId, match_date: plus(AUJ, -d), minutes: 18 + ((id * 7) % 15), is_starter: titulaire, opponent_level: adverse, opponent: null,
    threes_made: trois, twos_inside_made: deux, twos_outside_made: loin, free_throws_made: f, fouls: id % 4, shots_made: trois + deux + loin, points: trois * 3 + (deux + loin) * 2 + f, created_at: a(plus(AUJ, -d), "20:00"),
  });
  await ins("match_stats", [
    match(5001, NOAH, 71, 1, 2, 1, 0, "R3", false), match(5002, NOAH, 64, 2, 2, 0, 1, "R2", false), match(5003, NOAH, 57, 0, 3, 1, 1, "D1"),
    match(5004, NOAH, 50, 3, 2, 2, 1, "R2"), match(5005, NOAH, 43, 1, 3, 1, 2, "R3"), match(5006, NOAH, 36, 4, 3, 2, 2, "R2"),
    match(5007, NOAH, 22, 2, 2, 1, 1, "R1"), match(5008, NOAH, 15, 3, 4, 2, 3, "R2"), match(5009, NOAH, 8, 2, 3, 2, 2, "R2"),
    match(5101, SACHA, 9, 6, 4, 3, 5, "R1"), match(5102, SACHA, 23, 2, 5, 2, 2, "R2"), match(5103, INES, 8, 8, 7, 2, 1, "N3"),
    match(5104, THEO, 15, 3, 11, 1, 0, "D1"), match(5105, MOUSSA, 8, 1, 4, 0, 1, "D2"),
  ]);

  // --- hygiène de vie ----------------------------------------------------------
  const journees = [];
  for (let d = 40; d >= 1; d -= 1) {
    if (alea() < 0.25) continue;
    journees.push({ player_id: NOAH, log_date: plus(AUJ, -d), sleep_hours: 7 + entre(0, 5) / 2, hydration: entre(3, 5), carbs: entre(2, 5), proteins: entre(3, 5), vitamins: entre(2, 4) });
  }
  await ins("hygiene_logs", journees.map((j) => ({ id: uid((n += 1)), ...j, created_at: a(j.log_date, "20:00"), updated_at: a(j.log_date, "20:00") })));

  await ins("player_goals", [
    { id: uid((n += 1)), player_id: NOAH, title: "Tirs réussis à l'entraînement", target_value: 1000, current_value: 640, unit: "tirs", deadline: plus(AUJ, 60), created_by: ADMIN, created_at: a(plus(AUJ, -30), "08:00"), updated_at: a(plus(AUJ, -2), "08:00") },
    { id: uid((n += 1)), player_id: NOAH, title: "Moyenne de sommeil", target_value: 8, current_value: 8, unit: "h", deadline: null, achieved_at: a(plus(AUJ, -6), "08:00"), created_by: ADMIN, created_at: a(plus(AUJ, -50), "08:00"), updated_at: a(plus(AUJ, -6), "08:00") },
  ]);
  await ins("checkins", [{ id: uid((n += 1)), player_id: NOAH, question: "energy", score: 8, created_at: a(AUJ, "06:00") }]);

  // --- messages ----------------------------------------------------------------
  const msg = (d, h, channel, sender_id, body, systeme = false) => ({ id: uid((n += 1)), player_id: NOAH, sender_id, body, channel, is_system: systeme, created_at: a(plus(AUJ, -d), h) });
  await ins("conversation_messages", [
    msg(9, "16:02", "technique", NOAH, "Coach, j'ai fait mes 100 lancers : 71 réussis. Je bloque à droite."),
    msg(9, "17:10", "technique", TECH, "Bien joué, +6 sur la semaine dernière. Regarde ton coude à droite : il s'ouvre quand tu es fatigué."),
    msg(2, "12:30", "technique", NOAH, "Ok je filme ma prochaine séance"),
    msg(1, "13:02", "technique", TECH, "Parfait. Envoie-la-moi ici dès que c'est fait."),
    msg(1, "13:03", "technique", TECH, "Et pense à garder le coude sous le ballon jusqu'à la fin du geste."),
    msg(6, "09:00", "global", ADMIN, "Salut Noah ! Super match samedi, 23 points contre une R2. Continue comme ça."),
    msg(6, "10:15", "global", PARENT, "Merci coach, il était très content en rentrant."),
    msg(6, "18:40", "global", NOAH, "Merci ! On remet ça samedi"),
    msg(3, "18:05", "referent", ADMIN, "Comment se passe ta semaine de contrôles ?"),
    msg(3, "19:20", "referent", NOAH, "Bien, j'ai eu 15 en maths"),
    msg(12, "15:00", "physique", PHYS, "Cette semaine on ajoute du gainage, la vidéo est dans ton programme."),
  ]);
  const lu = (channel, d, h = "20:00") => ({ player_id: NOAH, user_id: NOAH, channel, last_read_at: a(plus(AUJ, -d), h) });
  await ins("conversation_reads", [lu("global", 5), lu("referent", 3), lu("physique", 11), lu("technique", 2)]);
  await ins("announcements", [
    { id: uid((n += 1)), author_id: ADMIN, audience: "all", title: "Stage de Noël", body: "Le stage a lieu du 27 au 29 décembre au gymnase de Meaux.\n\nDeux groupes : matin technique, après-midi jeu. Réponds dans ton fil Global si tu viens.", created_at: a(plus(AUJ, -1), "10:00") },
    { id: uid((n += 1)), author_id: PHYS, audience: "all", title: "Nouvelle routine cheville", body: "Cinq minutes, sans matériel, à faire avant chaque entraînement. Elle est dans ton programme.", created_at: a(plus(AUJ, -11), "10:00") },
  ]);
  await ins("announcement_reads", [{ announcement_id: uid(n), user_id: NOAH, read_at: a(plus(AUJ, -10), "10:00") }]);

  // --- challenges, essais, récompenses ------------------------------------------
  const mois = [-2, -1, 0].map((k) => {
    const [y, m] = AUJ.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 10);
  });
  const challenges = mois.flatMap((m) => challengesParDefaut(m).map((c) => ({ id: uid((n += 1)), video_url: "", created_at: a(m, "05:00"), updated_at: a(m, "05:00"), ...c })));
  await ins("challenges", challenges);
  const essais = [];
  for (const c of challenges.filter((c) => !c.metric)) {
    const passe = c.month < mois[2];
    const base = plus(c.month, passe ? 9 : 0);
    const essai = (id, part, jour = 0) => essais.push({ id: uid((n += 1)), challenge_id: c.id, player_id: id, value: Math.max(1, Math.round(c.target * part)), achieved_on: plus(base, jour), created_at: a(plus(base, jour), "18:00") });
    if (passe) {
      essai(NOAH, 0.8);
      essai(NOAH, c.kind === "libre" ? 0.9 : 1.1, 8);
    } else if (c.kind === "physique") essai(NOAH, 0.7);
    essai(SACHA, 1.2);
    essai(INES, 0.95);
    if (c.kind !== "libre") essai(MOUSSA, 0.6);
  }
  await ins("challenge_results", essais);
  const recompenses = [];
  for (let d = 30; d >= 1; d -= 1) if (d <= 11 ? d % 4 !== 3 : alea() < 0.4) recompenses.push({ player_id: NOAH, kind: "quetes", ref: plus(AUJ, -d), xp: 20 });
  for (const s of [14, 21]) recompenses.push({ player_id: NOAH, kind: "coffre", ref: lundi(plus(AUJ, -s)), xp: 75 });
  await ins("player_rewards", recompenses.map((r) => ({ ...r, created_at: a(r.ref, "19:00") })));
}
