import { getMyAnnouncements } from "@/app/actions/messages";
import { firstNames } from "@/lib/conversations";
import { formatAgoFr } from "@/lib/dates";
import { EnTete } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { MarquerLues } from "@/components/messages/MarquerLues";

export const metadata = { title: "Messages du club — VPF" };
export const dynamic = "force-dynamic";

/** Les messages du staff à tous les joueurs, du plus récent au plus ancien. */
export default async function AnnoncesPage() {
  const { announcements, unreadIds } = await getMyAnnouncements();
  const noms = await firstNames(announcements.map((a) => a.author_id ?? ""));

  return (
    <div>
      <EnTete titre="Messages du club">Ce que le staff écrit à tous les joueurs</EnTete>
      <MarquerLues ids={unreadIds} />

      {announcements.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-center">
          <Illu nom="annonces" taille={130} />
          <p className="ed-display mt-5 text-[28px]">Rien pour l&apos;instant</p>
          <p className="mt-2 max-w-[18rem] text-[15px] leading-relaxed text-meta">
            Stages, horaires, bonnes nouvelles : les messages du club arriveront ici.
          </p>
        </div>
      ) : (
        <ol className="mt-5 space-y-4">
          {announcements.map((a, i) => {
            const auteur = a.author_id ? noms.get(a.author_id) : null;
            return (
              <li key={a.id} className="ed-carte px-5 py-5">
                <div className="flex items-start gap-4">
                  {i === 0 && <Illu nom="messages-club" taille={60} />}
                  <div className="min-w-0">
                    <h2 className="ed-display text-[26px]">{a.title}</h2>
                    <p className="mt-1 text-[14px] text-meta">
                      {auteur ? `${auteur}, ` : ""}
                      {formatAgoFr(a.created_at)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{a.body}</p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
