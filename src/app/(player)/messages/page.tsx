import Link from "next/link";
import { createClient, getCachedUser } from "@/lib/supabase/server";
import { getMyAnnouncements } from "@/app/actions/messages";
import { getConversationChannels } from "@/lib/conversations";
import { EnTete } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { ListeFils } from "@/components/messages/ListeFils";
import { heureListe } from "@/components/messages/fils";

export const metadata = { title: "Messages — VPF" };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await getCachedUser();
  if (!user) return null;
  const supabase = await createClient();
  const [fils, { announcements, unreadIds }] = await Promise.all([
    getConversationChannels(supabase, { playerId: user.id, viewerId: user.id, viewer: "player" }),
    getMyAnnouncements(),
  ]);
  const derniere = announcements[0];
  const nouveau = unreadIds.length > 0;
  const nonLus = fils.filter((f) => f.hasUnread).length;

  return (
    <div>
      <EnTete titre="Messages">
        {nonLus > 0 ? `${nonLus} discussion${nonLus > 1 ? "s" : ""} à lire` : "Tout est lu"}
      </EnTete>

      {derniere && (
        <Link
          href="/annonces"
          className={`mt-5 flex items-center gap-4 px-5 py-4 transition-transform active:scale-[.985] ${
            nouveau ? "ed-nuit" : "ed-carte"
          }`}
        >
          <Illu nom="messages-club" taille={64} />
          <span className="min-w-0 flex-1">
            <span
              className={`flex items-baseline justify-between gap-3 text-[14px] font-semibold ${
                nouveau ? "text-warm" : "text-or-encre"
              }`}
            >
              {nouveau && unreadIds.length > 1 ? `${unreadIds.length} messages du club` : "Message du club"}
              <span className={nouveau ? "font-normal text-white/75" : "font-normal text-meta"}>
                {heureListe(derniere.created_at)}
              </span>
            </span>
            <span className={`ed-display mt-1.5 line-clamp-2 block text-[23px] ${nouveau ? "text-white" : ""}`}>
              {derniere.title}
            </span>
          </span>
        </Link>
      )}

      <div className="mt-3">
        <ListeFils fils={fils} joueurId={user.id} />
      </div>
    </div>
  );
}
