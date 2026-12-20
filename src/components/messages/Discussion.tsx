"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ConversationChannel, ConversationMessageWithSender } from "@/lib/types";
import { Illu } from "@/components/jeu/Illu";
import { FIL_JOUEUR, nomDuFil } from "./fils";
import { MessageThread } from "./MessageThread";

/** Une discussion en plein écran : en-tête navy, fil, zone de saisie. */
export function Discussion({
  fil,
  joueurId,
  messages,
}: {
  fil: ConversationChannel;
  joueurId: string;
  messages: ConversationMessageWithSender[];
}) {
  const cadre = useRef<HTMLDivElement>(null);

  // Le clavier d'iOS ne réduit pas la page, il la recouvre : sans ça la zone
  // de saisie passerait dessous. On colle le cadre à la partie visible.
  useEffect(() => {
    const vue = window.visualViewport;
    if (!vue) return;
    const caler = () => {
      const el = cadre.current;
      if (!el) return;
      el.style.height = `${vue.height}px`;
      el.style.transform = vue.offsetTop ? `translateY(${vue.offsetTop}px)` : "";
    };
    caler();
    vue.addEventListener("resize", caler);
    vue.addEventListener("scroll", caler);
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vue.removeEventListener("resize", caler);
      vue.removeEventListener("scroll", caler);
      document.body.style.overflow = avant;
    };
  }, []);

  const { nom, qui } = nomDuFil(fil);
  const look = FIL_JOUEUR[fil.kind];

  return (
    <div ref={cadre} className="fixed inset-x-0 top-0 z-[46] flex h-dvh flex-col bg-paper">
      <header className="shrink-0 bg-ink pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex h-[68px] w-full max-w-3xl items-center gap-2.5 px-2">
          <Link
            href="/messages"
            aria-label="Retour aux messages"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:bg-white/10"
          >
            <ArrowLeft size={24} />
          </Link>
          <Illu nom={look.illu} taille={46} priority />
          <div className="min-w-0">
            <h1 className="ed-display truncate text-[24px] text-white">
              {nom}
              {qui && <span className="text-white/70"> · {qui}</span>}
            </h1>
            <p className="mt-0.5 truncate text-[13px] text-white/75">{look.sous}</p>
          </div>
        </div>
      </header>
      <MessageThread
        key={fil.id}
        playerId={joueurId}
        currentUserId={joueurId}
        channel={fil.id}
        canWrite={fil.canWrite}
        initialMessages={messages}
        variant="editorial"
        className="mx-auto w-full max-w-3xl flex-1"
      />
    </div>
  );
}
