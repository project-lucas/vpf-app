import { PageHeader } from "@/components/ui/PageHeader";
import { ChallengesStaff, type Marque } from "@/components/coach/ChallengesStaff";
import { parisNow } from "@/lib/dates";
import { assurerChallenges, moisDe, moisSuivant } from "@/lib/jeu/assurer-challenges";
import { CHALLENGE_KINDS } from "@/lib/jeu/catalogue-challenges";
import { atteint, EPREUVES_MATCH, valeurMatch, type Challenge } from "@/lib/jeu/challenges";
import { getRecordsVpf } from "@/lib/jeu/records";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Challenges — VPF" };
export const dynamic = "force-dynamic";

type Nom = { first_name: string; last_name: string };

/**
 * Les challenges du mois, côté staff : les régler (ce mois-ci et le suivant,
 * que les joueurs ne voient pas encore), voir qui les a tentés, retirer un
 * score fantaisiste. La RLS limite les scores à ses joueurs (tous pour un
 * admin) ; les records, eux, sont ceux de tout le centre.
 */
export default async function ChallengesStaffPage() {
  const supabase = await createClient();
  // filet : le cron pose les challenges, mais la page marche même sans lui
  await assurerChallenges(supabase);
  const mois = moisDe(parisNow().date);
  const prochain = moisSuivant(mois);

  const [{ data: lignes }, { data: matchs }, records, { data: anciens }] = await Promise.all([
    supabase
      .from("challenges")
      .select("*, challenge_results(player_id, value, achieved_on)")
      .in("month", [mois, prochain]),
    supabase
      .from("match_stats")
      .select(
        "player_id, match_date, points, threes_made, twos_inside_made, twos_outside_made, free_throws_made",
      )
      .gte("match_date", mois)
      .lt("match_date", prochain),
    getRecordsVpf(),
    // le libellé des épreuves des mois passés, pour nommer leurs records
    supabase.from("challenges").select("slug, title, unit, illustration").order("month"),
  ]);

  type Ligne = Challenge & {
    challenge_results: { player_id: string; value: number; achieved_on: string }[];
  };
  const challenges = ((lignes ?? []) as Ligne[]).sort(
    (a, b) => CHALLENGE_KINDS.indexOf(a.kind) - CHALLENGE_KINDS.indexOf(b.kind),
  );

  const ids = new Set([
    ...challenges.flatMap((c) => c.challenge_results.map((r) => r.player_id)),
    ...(matchs ?? []).map((m) => m.player_id as string),
  ]);
  const { data: profils } = ids.size
    ? await supabase
        .from("profiles")
        .select("id, first_name, last_name")
        .in("id", [...ids])
    : { data: [] as (Nom & { id: string })[] };
  const noms = new Map((profils ?? []).map((p) => [p.id as string, `${p.first_name} ${p.last_name}`.trim()]));

  /** le meilleur essai de chaque joueur, du plus fort au moins fort */
  const marques = (c: Ligne): Marque[] => {
    const essais = c.metric
      ? c.month === mois
        ? (matchs ?? []).map((m) => ({
            player_id: m.player_id as string,
            value: valeurMatch(m, c.metric!),
            achieved_on: m.match_date as string,
          }))
        : []
      : c.challenge_results.map((r) => ({ ...r, value: Number(r.value) }));
    const meilleurs = new Map<string, Marque>();
    for (const e of essais) {
      const nom = noms.get(e.player_id);
      if (!nom || e.value <= 0) continue;
      const avant = meilleurs.get(e.player_id);
      if (avant && (c.higher_is_better ? avant.valeur >= e.value : avant.valeur <= e.value)) continue;
      meilleurs.set(e.player_id, {
        playerId: e.player_id,
        nom,
        valeur: e.value,
        le: e.achieved_on,
        reussi: atteint(c, e.value),
      });
    }
    return [...meilleurs.values()].sort((a, b) =>
      c.higher_is_better ? b.valeur - a.valeur : a.valeur - b.valeur,
    );
  };

  const epreuves = new Map<string, { label: string; unit: string; illu: string }>(
    (anciens ?? []).map((c) => [c.slug, { label: c.title, unit: c.unit, illu: c.illustration }]),
  );
  for (const e of EPREUVES_MATCH) epreuves.set(e.slug, { label: e.label, unit: e.unit, illu: e.illu });

  return (
    <>
      <PageHeader title="Challenges" subtitle="Quatre par mois, renouvelés le 1er." />
      <ChallengesStaff
        mois={mois}
        prochain={prochain}
        challenges={challenges.map(({ challenge_results, ...c }) => ({
          ...c,
          target: Number(c.target),
          max_value: Number(c.max_value),
          marques: marques({ ...c, challenge_results }),
        }))}
        records={[...records]
          // les records de match d'abord, puis les épreuves
          .sort((x, y) => Number(y.epreuve.startsWith("match-")) - Number(x.epreuve.startsWith("match-")))
          .flatMap((r) => {
            const e = epreuves.get(r.epreuve);
            return e
              ? [{ ...e, slug: r.epreuve, valeur: r.valeur, qui: `${r.prenom} ${r.initiale}.`, le: r.le }]
              : [];
          })}
      />
    </>
  );
}
