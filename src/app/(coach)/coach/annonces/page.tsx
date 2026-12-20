import { PageHeader } from "@/components/ui/PageHeader";
import { AnnoncesStaff } from "@/components/coach/AnnoncesStaff";
import { firstNames } from "@/lib/conversations";
import { getNavRole } from "@/lib/auth";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import type { Announcement } from "@/lib/types";

export const metadata = { title: "Message à tous — VPF" };
export const dynamic = "force-dynamic";

/** La messagerie globale : un message du staff, à tous les joueurs d'un coup. */
export default async function AnnoncesStaffPage() {
  const supabase = await createClient();
  const [user, role, { data: annonces }, { data: portee }, { data: lectures }] = await Promise.all([
    getCachedUser(),
    getNavRole(),
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(60),
    supabase.rpc("annonces_portee"),
    supabase.rpc("annonces_lectures"),
  ]);
  const liste = (annonces ?? []) as Announcement[];
  const noms = await firstNames(liste.map((a) => a.author_id ?? ""));
  const offres = new Map(
    ((portee ?? []) as { offre: string; joueurs: number }[]).map((p) => [p.offre, p.joueurs])
  );
  const lues = new Map(
    ((lectures ?? []) as { announcement_id: string; lectures: number }[]).map((l) => [l.announcement_id, l.lectures])
  );

  return (
    <>
      <PageHeader title="Message à tous" subtitle="Chaque joueur le reçoit sur son téléphone." />
      <AnnoncesStaff
        portee={{
          all: [...offres.values()].reduce((t, n) => t + n, 0),
          perf: offres.get("perf") ?? 0,
          formation: offres.get("formation") ?? 0,
        }}
        annonces={liste.map((a) => ({
          ...a,
          auteur: a.author_id ? (noms.get(a.author_id) ?? "") : "",
          lectures: lues.get(a.id) ?? 0,
          supprimable: role === "admin" || a.author_id === user?.id,
        }))}
      />
    </>
  );
}
