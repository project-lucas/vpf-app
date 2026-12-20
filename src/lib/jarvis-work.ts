import { z } from "zod";
import { createAdminClient } from "./supabase/admin";
import { getPlayersWithDiscipline } from "./coach-data";
import { getHomeRows } from "./staff-overview";
import { addDays, currentWeekStart, parisNow } from "./dates";
import { isMorningBriefConfigured } from "./briefs";
import { logStaffAction } from "./journal";
import { askJarvisStructured } from "./jarvis-model";
import { loadPlayerBundles, type PlayerBundle } from "./jarvis-context";
import { currentMonth, formatMonthFr, REPORT_DAY } from "./jarvis-drafts";
import { getPlayerMemories, memoryAsText, MEMORY_REFRESH_DAYS } from "./player-memory";
import { REVIEW_HEALTH_LABELS, REVIEW_REPLY_MAX_LENGTH } from "./constants";
import { getPainContext, PAIN_RULE } from "./pain-context";
import {
  callTimeout,
  CONTEXT,
  markFailed,
  PRIVATE_RULE,
  releaseOldErrors,
  RETRY_AFTER_MS,
  runChunks,
  saveDrafts,
  TONE,
  WriteError,
  type Ctx,
} from "./jarvis-runner";
import { prepareMatchReplies, prepareMessageReplies } from "./jarvis-replies";
import { prepareWeekendDebriefs } from "./weekend-debrief";
import { runKickoffs } from "./kickoff";

/**
 * Le passage de Jarvis : il PRÉPARE, le staff valide dans la file
 * « Aujourd'hui ». Les chantiers, dans l'ordre d'urgence :
 *  1. une réponse rédigée pour chaque message de la famille resté sans
 *     réponse du staff (`jarvis-replies.ts`) ;
 *  2. une réponse rédigée pour chaque bilan reçu sans réponse ;
 *  3. un retour sur chaque feuille de match récente (`jarvis-replies.ts`) ;
 *  4. le lundi, le debrief du week-end par groupe (`weekend-debrief.ts`) ;
 *  5. un message proposant une visio à chaque joueur en décrochage ;
 *  6. la fiche mémoire de chaque joueur, rafraîchie chaque semaine ;
 *  7. le rapport du mois aux parents, la veille de son envoi (le 28).
 *
 * Partout, la douleur du joueur (`pain-context.ts`) passe avant le reste.
 *
 * À l'échelle (des centaines de joueurs), le travail se fait par lots : un
 * appel au modèle traite plusieurs joueurs, plusieurs appels partent en
 * parallèle, et chaque passage s'arrête avant la limite de temps de la route —
 * le passage suivant (cron toutes les 10 min) reprend ce qui reste. Tout est
 * idempotent : un brouillon existe une fois par (nature, joueur, période).
 * Un lot en échec est marqué (`error`) pour ne pas être retenté en boucle.
 *
 * Rien ne part vers un joueur ou un parent depuis ce fichier, sauf la visio de
 * départ (`kickoff.ts`), automatisée de bout en bout avec des textes fixes.
 */

const SIZES = { review: 6, visio: 8, memory: 5, report: 6 } as const;
/** Un compte doit avoir au moins deux semaines dans le mois pour un rapport. */
const REPORT_MIN_DAYS = 14;
/** Les rapports du mois se préparent la veille de leur envoi (le 28), et jusqu'à la fin du mois. */
const REPORT_PREP_DAY = REPORT_DAY - 1;
/** Le repérage du décrochage tourne une fois par matin, avant le brief de 7h. */
const DROPOUT_SCAN_HOUR = 6;
/** Le debrief du week-end s'écrit le lundi à partir de 7h (avant la journée du staff). */
const DEBRIEF_HOUR = 7;

export interface JarvisWorkOptions {
  /** temps total dont dispose le passage */
  budgetMs?: number;
  /** forcer le repérage du décrochage hors de son créneau */
  scanDropout?: boolean;
  /** forcer les rapports du mois en cours avant la veille de l'envoi */
  reports?: boolean;
  /** forcer le debrief du week-end hors du lundi */
  debrief?: boolean;
}

export interface JarvisWorkResult {
  ok: boolean;
  error?: string;
  prepared: {
    messages: number;
    reviews: number;
    matches: number;
    debriefs: number;
    visios: number;
    memories: number;
    reports: number;
  };
  failed: number;
  /** il reste du travail : le passage suivant le reprendra */
  more: boolean;
}

// ---------------------------------------------------------------------------
// 1. Réponses aux bilans
// ---------------------------------------------------------------------------

const ReviewOut = z.object({
  replies: z.array(z.object({ reviewId: z.string(), reply: z.string(), reason: z.string() })),
});

const REVIEW_SYSTEM = `${CONTEXT}

Tu rédiges la réponse du coach au bilan hebdomadaire de chaque joueur. Le coach la relira, la corrigera si besoin et l'enverra sous son nom : n'écris pas de signature.

Une réponse = 2 à 4 phrases, au plus ${REVIEW_REPLY_MAX_LENGTH} signes. Elle reprend ce que le joueur a écrit (cite ses mots quand c'est utile), salue ce qui a marché, donne UNE piste concrète pour ce qu'il veut améliorer, et prend des nouvelles s'il signale une gêne ou une blessure (où, depuis quand, on adapte). Appuie-toi sur sa fiche mémoire et ses dernières réponses du coach pour la continuité, sans les répéter. Si le bilan est vide ou très court, encourage-le à en dire plus la semaine prochaine.

${TONE}

${PAIN_RULE}

Pour chaque bilan, renvoie reviewId (tel quel), reply, et reason : en une phrase pour le coach, ce sur quoi ta réponse s'appuie.`;

async function prepareReviewReplies(ctx: Ctx): Promise<number> {
  const weekStart = currentWeekStart();
  const weeks = [weekStart, addDays(weekStart, -7)];
  const { data: reviews } = await ctx.admin
    .from("weekly_reviews")
    .select(
      "id, player_id, week_start, went_well, to_improve, health_status, health_note, coach_reply, player:players!inner(status, position, offer, profile:profiles!players_id_fkey(first_name))"
    )
    .in("week_start", weeks)
    .eq("player.status", "active")
    .or("coach_reply.is.null,coach_reply.eq.");
  if (!reviews || reviews.length === 0) return 0;

  await releaseOldErrors(ctx, "review_reply");
  const { data: existing } = await ctx.admin
    .from("jarvis_drafts")
    .select("review_id")
    .eq("kind", "review_reply")
    .in("period", weeks);
  const drafted = new Set((existing ?? []).map((d) => d.review_id as string));
  const todo = reviews.filter((r) => !drafted.has(r.id));
  if (todo.length === 0) return 0;

  const playerIds = [...new Set(todo.map((r) => r.player_id as string))];
  const [memories, { data: summaries }, { data: pastReplies }, pain] = await Promise.all([
    getPlayerMemories(ctx.admin, playerIds),
    ctx.admin
      .from("weekly_summaries")
      .select("player_id, week_start, planned_count, done_count")
      .in("player_id", playerIds)
      .in("week_start", weeks),
    ctx.admin
      .from("weekly_reviews")
      .select("player_id, week_start, coach_reply")
      .in("player_id", playerIds)
      .not("coach_reply", "is", null)
      .neq("coach_reply", "")
      // borné par la date (pas par un total global qui priverait certains joueurs)
      .gte("week_start", addDays(weekStart, -42))
      .order("week_start", { ascending: false }),
    getPainContext(ctx.admin, playerIds),
  ]);

  return runChunks(ctx, todo, SIZES.review, async (chunk) => {
    const input = chunk.map((r) => {
      const player = Array.isArray(r.player) ? r.player[0] : r.player;
      const profile = player ? (Array.isArray(player.profile) ? player.profile[0] : player.profile) : null;
      const week = (summaries ?? []).find((s) => s.player_id === r.player_id && s.week_start === r.week_start);
      return {
        reviewId: r.id,
        prenom: profile?.first_name ?? "",
        poste: player?.position || "non renseigné",
        semaine: r.week_start,
        pointages: week ? `${week.done_count} faits / ${week.planned_count} prévus` : "inconnu",
        bienFait: r.went_well ?? "",
        aAmeliorer: r.to_improve ?? "",
        sante: r.health_status
          ? (REVIEW_HEALTH_LABELS[r.health_status as keyof typeof REVIEW_HEALTH_LABELS] ?? r.health_status)
          : "non renseignée",
        noteSante: r.health_note ?? "",
        douleur: pain.get(r.player_id as string)?.text ?? "",
        ficheMemoire: memoryAsText(memories.get(r.player_id as string)),
        dernieresReponsesDuCoach: (pastReplies ?? [])
          .filter((p) => p.player_id === r.player_id)
          .slice(0, 2)
          .map((p) => p.coach_reply),
      };
    });
    try {
      const { data, model } = await askJarvisStructured({
        schema: ReviewOut,
        system: REVIEW_SYSTEM,
        prompt: `Bilans à répondre (JSON) :\n${JSON.stringify(input)}`,
        effort: "low",
        timeoutMs: callTimeout(ctx),
      });
      const byId = new Map(data.replies.map((x) => [x.reviewId, x]));
      const rows = chunk.map((r) => {
        const out = byId.get(r.id);
        return {
          kind: "review_reply",
          player_id: r.player_id,
          review_id: r.id,
          period: r.week_start,
          body: out?.reply.trim().slice(0, REVIEW_REPLY_MAX_LENGTH) ?? "",
          reason: out?.reason.trim().slice(0, 300) ?? "",
          status: out?.reply.trim() ? "pending" : "error",
          model,
        };
      });
      await saveDrafts(ctx, rows);
      return rows.filter((x) => x.status === "pending").length;
    } catch (err) {
      if (err instanceof WriteError) throw err;
      await markFailed(ctx, "review_reply", chunk.map((r) => ({ playerId: r.player_id, period: r.week_start, reviewId: r.id })), err);
      return 0;
    }
  });
}

// ---------------------------------------------------------------------------
// 2. Visio pour les joueurs en décrochage
// ---------------------------------------------------------------------------

const VisioOut = z.object({
  messages: z.array(
    z.object({ playerId: z.string(), message: z.string(), checkin: z.string(), reason: z.string() })
  ),
});

const VISIO_SYSTEM = `${CONTEXT}

Certains joueurs montrent des signes de décrochage (discipline qui baisse plusieurs semaines de suite, énergie qui glisse, bilans qui raccourcissent ou manquent, plus d'échange). Pour chacun, écris le message que le coach enverra dans le fil Global pour PROPOSER UNE VISIO de 20 minutes cette semaine, afin de faire le point ensemble.

Le message : 2 à 3 phrases. Il part d'un intérêt sincère pour le joueur (ce qu'il vit, comment il se sent), propose la visio et demande quel créneau l'arrange. Il ne liste pas les signaux, ne culpabilise pas, ne parle pas de « décrochage » : le fil est lu aussi par les parents.

${PRIVATE_RULE}

${TONE}

${PAIN_RULE}

Écris aussi, pour chaque joueur, une seconde version plus légère (checkin) : sans visio, on prend simplement de ses nouvelles. 2 phrases : on a remarqué que c'était plus calme, on lui demande ce qui se passe de son côté, et on propose d'adapter son programme si besoin. Même ton, mêmes règles.

Pour chaque joueur, renvoie playerId (tel quel), message (la visio), checkin (la version légère), et reason : en une phrase pour le coach, ce qui t'inquiète.`;

async function prepareVisios(ctx: Ctx): Promise<number> {
  const weekStart = currentWeekStart();
  const players = await getPlayersWithDiscipline(ctx.admin);
  if (players.length === 0) return 0;
  // un lecteur réel pour le calcul du non-lu : le premier admin
  const { data: anyAdmin } = await ctx.admin.from("profiles").select("id").eq("role", "admin").limit(1).maybeSingle();
  const rows = await getHomeRows(ctx.admin, { viewerId: anyAdmin?.id ?? players[0].coach_id, isAdmin: true, players });
  const atRisk = rows.filter((r) => r.dropout);
  if (atRisk.length === 0) return 0;

  await releaseOldErrors(ctx, "visio");
  const { data: existing } = await ctx.admin
    .from("jarvis_drafts")
    .select("player_id")
    .eq("kind", "visio")
    .eq("period", weekStart);
  const done = new Set((existing ?? []).map((d) => d.player_id as string));
  const todo = atRisk.filter((r) => !done.has(r.id));
  if (todo.length === 0) return 0;
  const [memories, pain] = await Promise.all([
    getPlayerMemories(ctx.admin, todo.map((r) => r.id)),
    getPainContext(ctx.admin, todo.map((r) => r.id)),
  ]);

  return runChunks(ctx, todo, SIZES.visio, async (chunk) => {
    const input = chunk.map((r) => ({
      playerId: r.id,
      prenom: r.firstName,
      signaux: r.dropout?.reasons ?? [],
      douleur: pain.get(r.id)?.text ?? "",
      ficheMemoire: memoryAsText(memories.get(r.id)),
      dernierMessage: r.lastMessagePreview ?? "aucun",
    }));
    try {
      const { data, model } = await askJarvisStructured({
        schema: VisioOut,
        system: VISIO_SYSTEM,
        prompt: `Joueurs (JSON) :\n${JSON.stringify(input)}`,
        effort: "low",
        timeoutMs: callTimeout(ctx),
      });
      const byId = new Map(data.messages.map((x) => [x.playerId, x]));
      const out = chunk.map((r) => {
        const m = byId.get(r.id);
        return {
          kind: "visio",
          player_id: r.id,
          period: weekStart,
          body: m?.message.trim().slice(0, 800) ?? "",
          alt_body: m?.checkin.trim().slice(0, 800) ?? "",
          // les signaux restent lisibles pour le staff, même sans la phrase du modèle
          reason: [m?.reason.trim(), (r.dropout?.reasons ?? []).join(" · ")].filter(Boolean).join(" — ").slice(0, 400),
          status: m?.message.trim() ? "pending" : "error",
          model,
        };
      });
      await saveDrafts(ctx, out);
      return out.filter((x) => x.status === "pending").length;
    } catch (err) {
      if (err instanceof WriteError) throw err;
      await markFailed(ctx, "visio", chunk.map((r) => ({ playerId: r.id, period: weekStart, reviewId: null })), err);
      return 0;
    }
  });
}

// ---------------------------------------------------------------------------
// 3. Fiches mémoire
// ---------------------------------------------------------------------------

const MemoryOut = z.object({
  memories: z.array(
    z.object({
      playerId: z.string(),
      situation: z.string(),
      works: z.string(),
      blocks: z.string(),
      promised: z.string(),
      watch: z.string(),
    })
  ),
});

const MEMORY_SYSTEM = `${CONTEXT}

Tu tiens la fiche mémoire de chaque joueur : cinq phrases qui permettent à n'importe quel coach de reprendre le joueur en 30 secondes. Elle est lue par le staff seulement.

- situation : où il en est aujourd'hui (assiduité récente, forme, moment de la saison).
- works : ce qui marche chez lui (habitudes tenues, progrès visibles, points forts).
- blocks : ce qui coince (ce qu'il ne fait pas, ce qu'il dit trouver dur, douleurs).
- promised : ce que le staff lui a promis ou s'est engagé à faire (dans les réponses aux bilans, les messages, les notes). « Rien en cours. » s'il n'y a rien.
- watch : le point à surveiller dans les prochaines semaines.

Une phrase par rubrique, 200 signes au plus, prénom du joueur, faits datés quand c'est utile (« depuis trois semaines »). Tu pars de la fiche précédente et tu la mets à jour avec les nouvelles données : garde ce qui reste vrai, corrige ce qui a changé. Tu n'inventes rien : si une rubrique n'a pas de matière, dis-le en quelques mots (« Pas encore assez d'échanges pour le dire. »). Texte brut, sans Markdown.

Renvoie une entrée par joueur avec son playerId tel quel.`;

async function prepareMemories(ctx: Ctx): Promise<number> {
  const { data: players } = await ctx.admin.from("players").select("id").eq("status", "active");
  const ids = (players ?? []).map((p) => p.id as string);
  if (ids.length === 0) return 0;
  const { data: rows } = await ctx.admin.from("player_memories").select("player_id, updated_at").in("player_id", ids);
  const freshSince = Date.now() - MEMORY_REFRESH_DAYS * 86_400_000;
  const updated = new Map((rows ?? []).map((r) => [r.player_id as string, new Date(r.updated_at as string).getTime()]));
  // jamais faites d'abord, puis les plus anciennes
  const todo = ids
    .filter((id) => (updated.get(id) ?? 0) < freshSince)
    .sort((a, b) => (updated.get(a) ?? 0) - (updated.get(b) ?? 0));
  if (todo.length === 0) return 0;
  const memories = await getPlayerMemories(ctx.admin, todo);

  return runChunks(ctx, todo, SIZES.memory, async (chunk) => {
    const bundles = await loadPlayerBundles(ctx.admin, chunk, memories);
    try {
      const { data, model } = await askJarvisStructured({
        schema: MemoryOut,
        system: MEMORY_SYSTEM,
        prompt: `Date : ${parisNow().date}.\nJoueurs (JSON, « memory » = fiche précédente) :\n${JSON.stringify(bundles.map(bundleForModel))}`,
        effort: "medium",
        timeoutMs: callTimeout(ctx),
      });
      const byId = new Map(data.memories.map((m) => [m.playerId, m]));
      const now = new Date().toISOString();
      const out = chunk.map((id) => {
        const m = byId.get(id);
        const clip = (s: string | undefined) => (s ?? "").trim().slice(0, 240);
        return m
          ? {
              player_id: id,
              sections: {
                situation: clip(m.situation),
                works: clip(m.works),
                blocks: clip(m.blocks),
                promised: clip(m.promised),
                watch: clip(m.watch),
              },
              error: null,
              model,
              updated_at: now,
            }
          : { player_id: id, sections: memories.get(id)?.sections ?? {}, error: "absent de la réponse", model, updated_at: now };
      });
      const { error } = await ctx.admin.from("player_memories").upsert(out, { onConflict: "player_id" });
      if (error) throw new WriteError(`fiches mémoire non enregistrées : ${error.message}`);
      return out.filter((x) => !x.error).length;
    } catch (err) {
      if (err instanceof WriteError) throw err;
      ctx.failed += chunk.length;
      const message = err instanceof Error ? err.message : "erreur inconnue";
      console.error("[jarvis-work] mémoire en échec", { count: chunk.length, message });
      // retentée dans 6 h (date antidatée), la fiche précédente reste en place
      const retryAt = new Date(Date.now() - MEMORY_REFRESH_DAYS * 86_400_000 + RETRY_AFTER_MS).toISOString();
      const { error } = await ctx.admin.from("player_memories").upsert(
        chunk.map((id) => ({
          player_id: id,
          sections: memories.get(id)?.sections ?? {},
          error: message.slice(0, 300),
          updated_at: retryAt,
        })),
        { onConflict: "player_id" }
      );
      if (error) throw new WriteError(`échec non enregistré : ${error.message}`);
      return 0;
    }
  });
}

function bundleForModel(b: PlayerBundle) {
  return {
    playerId: b.id,
    prenom: b.firstName,
    poste: b.position || "non renseigné",
    club: b.club,
    offre: b.offer,
    dispo: b.availability,
    objectifSaison: b.seasonGoal,
    arrive: b.createdAt.slice(0, 10),
    semaines: b.weeks,
    bilans: b.reviews,
    matchs: b.matches,
    objectifs: b.goals,
    notesPrivees: b.notes,
    focus: b.focus,
    filGlobal: b.messages,
    memory: b.memory,
  };
}

// ---------------------------------------------------------------------------
// 4. Rapports du mois aux parents
// ---------------------------------------------------------------------------

const ReportOut = z.object({
  reports: z.array(z.object({ playerId: z.string(), report: z.string(), reason: z.string() })),
});

const REPORT_SYSTEM = `${CONTEXT}

Tu rédiges le compte rendu mensuel adressé aux PARENTS de chaque joueur. Il part dans le fil privé « Parents » (les parents et le staff, sans le joueur) après relecture du staff : n'écris pas de signature.

Forme : « Bonjour, voici le point du mois de <mois> pour <prénom> : » puis trois courts paragraphes séparés par une ligne vide, chacun commençant par son intitulé :
Assiduité : ce qu'il a fait de son programme (pointages, bilans rendus), sans pourcentage brut si le chiffre est faible — dis-le avec tact.
Progrès : ce qui a avancé (matchs, objectifs, ce qu'il dit lui-même dans ses bilans).
Objectif du mois prochain : UN cap concret et atteignable.
Puis une phrase de fin chaleureuse. 900 signes au plus.

Tu parles du joueur à la troisième personne, avec bienveillance : les parents peuvent lui montrer. Jamais de diagnostic médical (une gêne se dit « une gêne au genou dont on tient compte »), jamais de reproche, jamais d'information absente des données. S'il y a peu de données, fais court et dis-le simplement. Texte brut, sans Markdown.

${PRIVATE_RULE} Le rapport parle du basket : programme, bilans, matchs, objectifs. Si le champ « douleur » signale une gêne, dis simplement qu'on en tient compte et qu'on a adapté son programme, sans détail médical.

Pour chaque joueur, renvoie playerId (tel quel), report, et reason : en une phrase pour le coach, le point qu'il doit vérifier avant d'envoyer.`;

async function prepareReports(ctx: Ctx, period: string): Promise<number> {
  const [y, m] = period.split("-").map(Number);
  const monthStart = `${period}-01`;
  const monthEnd = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const cutoff = new Date(new Date(`${monthEnd}T23:59:59Z`).getTime() - REPORT_MIN_DAYS * 86_400_000).toISOString();

  const { data: players } = await ctx.admin
    .from("players")
    .select("id")
    .eq("status", "active")
    .lte("created_at", cutoff);
  // le rapport part dans le fil Parents (0048) : sans parent inscrit, personne ne le lirait
  const { data: links } = await ctx.admin
    .from("parent_links")
    .select("player_id")
    .in("player_id", (players ?? []).map((p) => p.id as string));
  const withParents = new Set((links ?? []).map((l) => l.player_id as string));
  const ids = (players ?? []).map((p) => p.id as string).filter((id) => withParents.has(id));
  if (ids.length === 0) return 0;
  await releaseOldErrors(ctx, "parent_report");
  const { data: existing } = await ctx.admin
    .from("jarvis_drafts")
    .select("player_id")
    .eq("kind", "parent_report")
    .eq("period", period);
  const done = new Set((existing ?? []).map((d) => d.player_id as string));
  const todo = ids.filter((id) => !done.has(id));
  if (todo.length === 0) return 0;
  const [memories, pain] = await Promise.all([getPlayerMemories(ctx.admin, todo), getPainContext(ctx.admin, todo)]);
  const monthLabel = formatMonthFr(period);

  return runChunks(ctx, todo, SIZES.report, async (chunk) => {
    const [bundles, { data: weeks }, { data: reviews }, { data: matches }] = await Promise.all([
      loadPlayerBundles(ctx.admin, chunk, memories),
      ctx.admin
        .from("weekly_summaries")
        .select("player_id, week_start, planned_count, done_count")
        .in("player_id", chunk)
        .gte("week_start", monthStart)
        .lte("week_start", monthEnd),
      ctx.admin
        .from("weekly_reviews")
        .select("player_id, week_start, went_well, to_improve, health_status")
        .in("player_id", chunk)
        .gte("week_start", monthStart)
        .lte("week_start", monthEnd),
      ctx.admin
        .from("match_stats")
        .select("player_id, match_date, points, minutes")
        .in("player_id", chunk)
        .gte("match_date", monthStart)
        .lte("match_date", monthEnd),
    ]);
    const input = bundles.map((b) => {
      const w = (weeks ?? []).filter((x) => x.player_id === b.id);
      const planned = w.reduce((s, x) => s + x.planned_count, 0);
      const doneCount = w.reduce((s, x) => s + x.done_count, 0);
      return {
        playerId: b.id,
        prenom: b.firstName,
        mois: monthLabel,
        semaines: w.map((x) => ({ semaine: x.week_start, faits: x.done_count, prevus: x.planned_count })),
        assiduiteMois: planned > 0 ? `${doneCount} faits sur ${planned} prévus` : "rien de prévu ce mois",
        bilansRendus: `${(reviews ?? []).filter((x) => x.player_id === b.id).length} sur ${w.length || 4}`,
        bilans: (reviews ?? [])
          .filter((x) => x.player_id === b.id)
          .map((x) => ({ semaine: x.week_start, bienFait: x.went_well, aAmeliorer: x.to_improve })),
        matchs: (matches ?? []).filter((x) => x.player_id === b.id),
        objectifs: b.goals,
        focus: b.focus,
        douleur: pain.get(b.id)?.text ?? "",
        ficheMemoire: b.memory,
      };
    });
    try {
      const { data, model } = await askJarvisStructured({
        schema: ReportOut,
        system: REPORT_SYSTEM,
        prompt: `Rapports de ${monthLabel} (JSON) :\n${JSON.stringify(input)}`,
        effort: "low",
        timeoutMs: callTimeout(ctx),
      });
      const byId = new Map(data.reports.map((r) => [r.playerId, r]));
      const out = chunk.map((id) => {
        const r = byId.get(id);
        return {
          kind: "parent_report",
          player_id: id,
          period,
          body: r?.report.trim().slice(0, 1500) ?? "",
          reason: r?.reason.trim().slice(0, 300) ?? "",
          status: r?.report.trim() ? "pending" : "error",
          model,
        };
      });
      await saveDrafts(ctx, out);
      return out.filter((x) => x.status === "pending").length;
    } catch (err) {
      if (err instanceof WriteError) throw err;
      await markFailed(ctx, "parent_report", chunk.map((id) => ({ playerId: id, period, reviewId: null })), err);
      return 0;
    }
  });
}

// ---------------------------------------------------------------------------

export async function runJarvisWork(options: JarvisWorkOptions = {}): Promise<JarvisWorkResult> {
  const prepared = { messages: 0, reviews: 0, matches: 0, debriefs: 0, visios: 0, memories: 0, reports: 0 };
  if (!isMorningBriefConfigured()) {
    return { ok: false, error: "ANTHROPIC_API_KEY absente : Jarvis ne peut rien préparer.", prepared, failed: 0, more: false };
  }
  const started = Date.now();
  const budget = options.budgetMs ?? 50_000;
  const ctx: Ctx = {
    admin: createAdminClient(),
    timeLeft: () => budget - (Date.now() - started),
    failed: 0,
    more: false,
  };
  const now = parisNow();

  // d'abord : un créneau de visio reçu ne doit pas devenir un brouillon de
  // réponse. Un agenda en panne n'arrête pas le reste du passage.
  try {
    await runKickoffs(ctx.timeLeft);
  } catch (err) {
    console.error("[jarvis-work] visios de départ", { message: err instanceof Error ? err.message : "" });
  }

  try {
    prepared.messages = await prepareMessageReplies(ctx);
    if (!ctx.more) prepared.reviews = await prepareReviewReplies(ctx);
    if (!ctx.more) prepared.matches = await prepareMatchReplies(ctx);
    const hour = Math.floor(now.minutesOfDay / 60);
    if (!ctx.more && (options.debrief || (now.isoWeekday === 1 && hour >= DEBRIEF_HOUR && hour < DEBRIEF_HOUR + 6))) {
      prepared.debriefs = await prepareWeekendDebriefs(ctx);
    }
    if (!ctx.more && (options.scanDropout || hour === DROPOUT_SCAN_HOUR)) {
      prepared.visios = await prepareVisios(ctx);
    }
    if (!ctx.more) prepared.memories = await prepareMemories(ctx);
    const dayOfMonth = Number(now.date.slice(8, 10));
    if (!ctx.more && (options.reports || dayOfMonth >= REPORT_PREP_DAY)) {
      prepared.reports = await prepareReports(ctx, currentMonth(now.date));
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "erreur inconnue";
    console.error("[jarvis-work] passage interrompu", { message });
    return { ok: false, error: message, prepared, failed: ctx.failed, more: true };
  }

  const parts = [
    prepared.messages && `${prepared.messages} réponse${prepared.messages > 1 ? "s" : ""} à des messages`,
    prepared.matches && `${prepared.matches} retour${prepared.matches > 1 ? "s" : ""} de match`,
    prepared.debriefs && `${prepared.debriefs} debrief${prepared.debriefs > 1 ? "s" : ""} du week-end`,
    prepared.reviews && `${prepared.reviews} réponse${prepared.reviews > 1 ? "s" : ""} de bilan`,
    prepared.visios && `${prepared.visios} proposition${prepared.visios > 1 ? "s" : ""} de visio`,
    prepared.memories && `${prepared.memories} fiche${prepared.memories > 1 ? "s" : ""} mémoire`,
    prepared.reports && `${prepared.reports} rapport${prepared.reports > 1 ? "s" : ""} aux parents`,
  ].filter(Boolean);
  if (parts.length > 0) {
    await logStaffAction({
      actorId: null,
      actorKind: "claude",
      playerId: null,
      action: "jarvis_prepared",
      summary: `a préparé ${parts.join(" · ")}`,
    });
  }
  return { ok: ctx.failed === 0, prepared, failed: ctx.failed, more: ctx.more };
}
