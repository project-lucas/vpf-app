import { getCachedUser } from "@/lib/supabase/server";
import { tableauRecords } from "@/lib/jeu/challenges";
import { getActes, getEtatJeu } from "@/lib/jeu/etat";
import { getRecordsVpf } from "@/lib/jeu/records";
import { EnTete, SectionHead } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { TableauRecords } from "@/components/challenges/TableauRecords";

export const metadata = { title: "Records de VPF" };
export const dynamic = "force-dynamic";

/** Le mur des records : la meilleure marque du centre, épreuve par épreuve. */
export default async function RecordsPage() {
  const user = await getCachedUser();
  if (!user) return null;
  const [records, etat, actes] = await Promise.all([
    getRecordsVpf(),
    getEtatJeu(user.id),
    getActes(user.id),
  ]);
  const { match, epreuves } = tableauRecords(records, etat.challenges, actes.matchs);
  const aMoi = [...match, ...epreuves].filter((l) => l.vpf?.moi).length;

  return (
    <div>
      <EnTete titre="Records de VPF" action={<Illu nom="podium" taille={84} priority />}>
        {aMoi > 0
          ? `Tu en tiens ${aMoi}. À toi de les garder.`
          : "La meilleure marque du centre, épreuve par épreuve."}
      </EnTete>
      <section className="mt-6">
        <SectionHead>En match</SectionHead>
        <TableauRecords lignes={match} />
      </section>
      {epreuves.length > 0 && (
        <section className="mt-6">
          <SectionHead>En challenge</SectionHead>
          <TableauRecords lignes={epreuves} />
        </section>
      )}
    </div>
  );
}
