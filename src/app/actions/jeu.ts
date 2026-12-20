"use server";

import { revalidatePath } from "next/cache";
import { requireStaffProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import { currentWeekStart, parisNow } from "@/lib/dates";
import {
  CHALLENGE_KINDS,
  ILLUS_CHALLENGE,
  type ChallengeKind,
  type MatchMetric,
} from "@/lib/jeu/catalogue-challenges";
import { XP_TENTATIVE } from "@/lib/jeu/challenges";
import { calculerEtat, getActes } from "@/lib/jeu/etat";
import { tirerCoffre, XP_QUETES } from "@/lib/jeu/quetes";
import { revaliderJoueur } from "@/lib/jeu/revalider";
import type { ActionResult } from "@/lib/types";

type Gain = { ok: true; xp: number } | { ok: false; error: string };

const EXPIREE = { ok: false as const, error: "Session expirée." };

/**
 * Récupère la récompense des quêtes du jour. Les quêtes sont revérifiées ici,
 * depuis la base ; la ligne s'écrit en service_role car le joueur n'a aucun
 * droit d'écriture sur `player_rewards` (sinon il se servirait).
 */
export async function recupererQuetes(): Promise<Gain> {
  const user = await getCachedUser();
  if (!user) return EXPIREE;
  const etat = calculerEtat(user.id, await getActes(user.id));
  if (!etat.quetes.bouclees) return { ok: false, error: "Il te reste une quête à finir." };
  if (etat.quetes.recuperees) return { ok: false, error: "Déjà récupéré aujourd'hui." };

  const { error } = await createAdminClient()
    .from("player_rewards")
    .insert({ player_id: user.id, kind: "quetes", ref: parisNow().date, xp: XP_QUETES });
  if (error) return { ok: false, error: "Récupération impossible." };
  revaliderJoueur();
  return { ok: true, xp: XP_QUETES };
}

/** Ouvre le coffre de la semaine : le contenu est tiré ici, une seule fois. */
export async function ouvrirCoffre(): Promise<Gain> {
  const user = await getCachedUser();
  if (!user) return EXPIREE;
  const etat = calculerEtat(user.id, await getActes(user.id));
  if (etat.coffre.fait < etat.coffre.cible) return { ok: false, error: "Le coffre est encore fermé." };
  if (etat.coffre.ouvert) return { ok: false, error: "Coffre déjà ouvert cette semaine." };

  const xp = tirerCoffre(Math.random());
  const { error } = await createAdminClient()
    .from("player_rewards")
    .insert({ player_id: user.id, kind: "coffre", ref: currentWeekStart(), xp });
  if (error) return { ok: false, error: "Ouverture impossible." };
  revaliderJoueur();
  return { ok: true, xp };
}

export type ResultatEssai =
  | {
      ok: true;
      /** XP gagnée par cet essai (0 si déjà acquise) */
      xp: number;
      reussi: boolean;
      recordPerso: boolean;
      recordVpf: boolean;
    }
  | { ok: false; error: string };

/**
 * Note un essai du jour sur un challenge. Un essai par jour est gardé : le
 * meilleur. Le droit d'écrire, le plafond et la date sont vérifiés par la base.
 */
export async function noterChallenge(challengeId: string, value: number): Promise<ResultatEssai> {
  const supabase = await createClient();
  const user = await getCachedUser();
  if (!user) return EXPIREE;
  const valeur = Math.round(value * 10) / 10;
  if (!Number.isFinite(valeur) || valeur <= 0) return { ok: false, error: "Score invalide." };

  const avant = calculerEtat(user.id, await getActes(user.id)).challenges.find(
    (c) => c.challenge.id === challengeId
  );
  if (!avant || avant.challenge.metric) return { ok: false, error: "Challenge introuvable." };
  const { challenge } = avant;
  if (valeur > challenge.max_value) {
    return { ok: false, error: `Le maximum est ${challenge.max_value} ${challenge.unit}.` };
  }
  const mieux = (a: number, b: number | null) =>
    b === null || (challenge.higher_is_better ? a > b : a < b);

  const today = parisNow().date;
  const { data: records } = await supabase.rpc("vpf_records");
  const record = ((records ?? []) as { epreuve: string; valeur: number | string }[]).find(
    (r) => r.epreuve === challenge.slug
  );

  const duJour = avant.essais.find((e) => e.date === today);
  if (duJour && !mieux(valeur, duJour.value)) {
    return { ok: false, error: `Tu as déjà fait mieux aujourd'hui : ${duJour.value} ${challenge.unit}.` };
  }
  const { error } = duJour
    ? await supabase
        .from("challenge_results")
        .update({ value: valeur })
        .eq("challenge_id", challengeId)
        .eq("player_id", user.id)
        .eq("achieved_on", today)
    : await supabase
        .from("challenge_results")
        .insert({ challenge_id: challengeId, player_id: user.id, value: valeur, achieved_on: today });
  if (error) return { ok: false, error: "Enregistrement impossible." };

  const reussi = challenge.higher_is_better
    ? valeur >= challenge.target
    : valeur <= challenge.target;
  const xpApres = Math.max(avant.xp, reussi ? challenge.xp : XP_TENTATIVE);
  revaliderJoueur();
  return {
    ok: true,
    xp: xpApres - avant.xp,
    reussi: reussi && !avant.reussi,
    recordPerso: avant.ancien !== null || avant.meilleur !== null
      ? mieux(valeur, avant.meilleur) && mieux(valeur, avant.ancien)
      : false,
    recordVpf: mieux(valeur, record ? Number(record.valeur) : null),
  };
}

/** Retire un essai mal saisi (faute de frappe). */
export async function retirerEssai(challengeId: string, date: string): Promise<ActionResult> {
  const supabase = await createClient();
  const user = await getCachedUser();
  if (!user) return EXPIREE;
  const { error } = await supabase
    .from("challenge_results")
    .delete()
    .eq("challenge_id", challengeId)
    .eq("player_id", user.id)
    .eq("achieved_on", date);
  if (error) return { ok: false, error: "Suppression impossible." };
  revaliderJoueur();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Côté staff
// ---------------------------------------------------------------------------

export interface SaisieChallenge {
  title: string;
  description: string;
  unit: string;
  target: number;
  max_value: number;
  higher_is_better: boolean;
  xp: number;
  illustration: string;
  video_url: string;
  metric: MatchMetric | null;
  /** épreuve du catalogue, ou "" pour une épreuve inventée */
  slug: string;
}

const METRICS: MatchMetric[] = ["points", "threes", "twos", "free_throws"];

const slugify = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/**
 * Le staff retire les scores fantaisistes d'un joueur sur un challenge : il
 * peut le retenter. La RLS (0057) limite à ses joueurs, tous pour un admin.
 */
export async function retirerEssaiJoueur(challengeId: string, playerId: string): Promise<ActionResult> {
  const staff = await requireStaffProfile();
  if (!staff.ok) return staff;
  const { error, count } = await (await createClient())
    .from("challenge_results")
    .delete({ count: "exact" })
    .eq("challenge_id", challengeId)
    .eq("player_id", playerId);
  if (error || !count) return { ok: false, error: "Suppression impossible." };
  revalidatePath("/coach/challenges");
  return { ok: true };
}

/**
 * Le staff règle un challenge du mois. Dès qu'un joueur a tenté l'épreuve,
 * celle-ci ne change plus (les scores n'auraient plus de sens) : seuls le
 * texte, la cible et l'XP restent modifiables.
 */
export async function enregistrerChallenge(id: string, s: SaisieChallenge): Promise<ActionResult> {
  const staff = await requireStaffProfile();
  if (!staff.ok) return staff;
  const supabase = await createClient();

  const title = s.title.trim().slice(0, 80);
  if (title.length < 3) return { ok: false, error: "Donne un nom au challenge." };
  if (!(s.target > 0) || !(s.max_value >= s.target) || s.max_value > 100_000) {
    return { ok: false, error: "La cible doit être positive et sous le maximum." };
  }
  if (!Number.isInteger(s.xp) || s.xp < 10 || s.xp > 500) {
    return { ok: false, error: "L'XP se règle entre 10 et 500." };
  }
  const video = s.video_url.trim();
  if (video && !/^https:\/\//.test(video)) {
    return { ok: false, error: "Le lien de la vidéo doit commencer par https://" };
  }

  const { data: actuel } = await supabase
    .from("challenges")
    .select("kind, slug, challenge_results(count)")
    .eq("id", id)
    .maybeSingle();
  if (!actuel || !CHALLENGE_KINDS.includes(actuel.kind as ChallengeKind)) {
    return { ok: false, error: "Challenge introuvable." };
  }
  const essais =
    (actuel.challenge_results as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
  const match = actuel.kind === "match";
  if (match && (!s.metric || !METRICS.includes(s.metric))) {
    return { ok: false, error: "Choisis la statistique de match à suivre." };
  }
  const slug = match
    ? `match-${s.metric!.replace("_", "-")}`
    : slugify(s.slug || title) || "challenge";
  if (essais > 0 && slug !== actuel.slug) {
    return {
      ok: false,
      error: "Des joueurs ont déjà tenté ce challenge : garde l'épreuve, change la cible ou le texte.",
    };
  }

  const { error, count } = await supabase
    .from("challenges")
    .update(
      {
        title,
        description: s.description.trim().slice(0, 600),
        unit: s.unit.trim().slice(0, 24),
        target: s.target,
        max_value: s.max_value,
        higher_is_better: match ? true : s.higher_is_better,
        xp: s.xp,
        illustration: (ILLUS_CHALLENGE as readonly string[]).includes(s.illustration)
          ? s.illustration
          : "challenges",
        video_url: video,
        metric: match ? s.metric : null,
        slug,
      },
      { count: "exact" }
    )
    .eq("id", id);
  if (error || !count) return { ok: false, error: "Enregistrement impossible." };
  revalidatePath("/coach/challenges");
  return { ok: true };
}
