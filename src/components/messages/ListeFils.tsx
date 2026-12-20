"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ConversationChannel } from "@/lib/types";
import { Illu } from "@/components/jeu/Illu";
import { FIL_JOUEUR, heureListe, nomDuFil } from "./fils";

/** Les discussions du joueur : une ligne par fil, la plus récente en tête. */
export function ListeFils({ fils, joueurId }: { fils: ConversationChannel[]; joueurId: string }) {
  const router = useRouter();

  // un message arrive pendant qu'on regarde la liste : on la relit
  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel(`liste-${joueurId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_messages",
          filter: `player_id=eq.${joueurId}`,
        },
        () => router.refresh()
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [joueurId, router]);

  return (
    <ul className="divide-y divide-hair">
      {fils.map((f) => {
        const { nom, qui } = nomDuFil(f);
        const apercu = f.last
          ? `${f.last.fromMe ? "Toi : " : f.last.fromName ? `${f.last.fromName} : ` : ""}${f.last.body}`
          : FIL_JOUEUR[f.kind].sous;
        return (
          <li key={f.id}>
            <Link
              href={`/messages/${encodeURIComponent(f.id)}`}
              className="flex min-h-[84px] items-center gap-3.5 py-3 transition-transform active:scale-[.985]"
            >
              <Illu nom={FIL_JOUEUR[f.kind].illu} taille={56} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[18px] font-bold">
                    {nom}
                    {qui && <span className="ml-1.5 text-[15px] font-medium text-meta">{qui}</span>}
                  </span>
                  {f.last && (
                    <span className={`shrink-0 text-[13px] ${f.hasUnread ? "font-bold text-orange" : "text-meta"}`}>
                      {heureListe(f.last.at)}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex items-center gap-2.5">
                  <span
                    className={`line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug ${
                      f.hasUnread ? "font-semibold text-ink" : "text-meta"
                    }`}
                  >
                    {apercu}
                  </span>
                  {f.hasUnread && (
                    <span className="h-3 w-3 shrink-0 rounded-full bg-orange">
                      <span className="sr-only">Non lu</span>
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
