"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getConversationMessages, getUnreadChannels } from "@/app/actions/messages";
import { createClient } from "@/lib/supabase/client";
import { verrouillerDefilement } from "@/lib/defilement";
import { tapFeedback } from "@/lib/feedback";
import type { ConversationChannel, ConversationMessageWithSender } from "@/lib/types";
import { Illu } from "@/components/jeu/Illu";
import { illuDuFil, nomDuFil, sousDuFil } from "./fils";
import { MessageThread } from "./MessageThread";

const GUET_MS = 30_000;
/** en dessous, la partie visible s'est réduite pour une barre du navigateur,
 *  pas pour un clavier */
const CLAVIER_MIN = 130;

/**
 * L'onglet Messages du joueur : la discussion est déjà ouverte (son référent
 * d'abord), les autres sont au-dessus, à un toucher. Le cadre vit entre la
 * barre du haut et celle du bas, et passe en plein écran dès que le clavier
 * sort.
 */
export function Messagerie({
  fils,
  actif: actifInitial,
  joueurId,
  messages: messagesInitiaux,
  club,
}: {
  fils: ConversationChannel[];
  actif: string;
  joueurId: string;
  messages: ConversationMessageWithSender[];
  /** messages du club non lus ; null = il n'y en a jamais eu */
  club: { nonLus: number } | null;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const [clavier, setClavier] = useState(false);
  const [actif, setActif] = useState(actifInitial);
  const [messages, setMessages] = useState(messagesInitiaux);
  const [charge, setCharge] = useState(false);
  const [nonLus, setNonLus] = useState(
    () => new Set(fils.filter((f) => f.hasUnread && f.id !== actifInitial).map((f) => f.id))
  );
  const demande = useRef(actifInitial);

  // Le clavier d'iOS ne réduit pas la page, il la recouvre : sans ça la zone de
  // saisie passerait dessous. On colle alors le cadre à la partie visible.
  useEffect(() => {
    const liberer = verrouillerDefilement();
    const vue = window.visualViewport;
    if (!vue) return liberer;
    const caler = () => {
      const el = cadre.current;
      if (!el) return;
      const ouvert = window.innerHeight - vue.height > CLAVIER_MIN;
      setClavier(ouvert);
      el.style.height = ouvert ? `${vue.height}px` : "";
      el.style.transform = ouvert && vue.offsetTop ? `translateY(${vue.offsetTop}px)` : "";
    };
    caler();
    vue.addEventListener("resize", caler);
    vue.addEventListener("scroll", caler);
    return () => {
      vue.removeEventListener("resize", caler);
      vue.removeEventListener("scroll", caler);
      liberer();
    };
  }, []);

  const ouvrir = useCallback(
    (id: string) => {
      if (demande.current === id) return;
      tapFeedback();
      demande.current = id;
      setActif(id);
      setCharge(true);
      setNonLus((s) => new Set([...s].filter((x) => x !== id)));
      void getConversationMessages(joueurId, id).then((frais) => {
        if (demande.current !== id) return;
        setMessages(frais);
        setCharge(false);
      });
    },
    [joueurId]
  );

  // Les points rouges des autres discussions : tout de suite par le temps réel,
  // et toutes les 30 s pour un réseau qui bloque les WebSockets. La discussion
  // ouverte, elle, se marque lue toute seule.
  const ids = fils.map((f) => f.id).join(",");
  useEffect(() => {
    const guetter = async () => {
      const cles = await getUnreadChannels(joueurId, ids.split(","));
      setNonLus(new Set(cles.filter((c) => c !== demande.current)));
    };
    const supabase = createClient();
    const canal = supabase
      .channel(`fils-${joueurId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_messages",
          filter: `player_id=eq.${joueurId}`,
        },
        () => void guetter()
      )
      .subscribe();
    const minuteur = setInterval(() => void guetter(), GUET_MS);
    const focus = () => void guetter();
    window.addEventListener("focus", focus);
    return () => {
      void supabase.removeChannel(canal);
      clearInterval(minuteur);
      window.removeEventListener("focus", focus);
    };
  }, [ids, joueurId]);

  const fil = fils.find((f) => f.id === actif) ?? fils[0];
  const { nom, role } = nomDuFil(fil);

  return (
    <div
      ref={cadre}
      className={`fixed inset-x-0 flex flex-col bg-paper ${
        clavier
          ? "top-0 z-[46] h-dvh pt-[env(safe-area-inset-top)]"
          : // sous la barre du haut (58 px), au-dessus de l'onglet qui dépasse (64 + 12)
            "bottom-[calc(76px+env(safe-area-inset-bottom))] top-[calc(58px+env(safe-area-inset-top))] z-20"
      }`}
    >
      {/* le clavier sorti, on garde toute la place pour lire et écrire */}
      {!clavier && (
        <div className="shrink-0 border-b border-hair bg-card">
          <div className="mx-auto flex w-full max-w-3xl overflow-x-auto px-2 pt-2 scrollbar-none">
            <div role="tablist" aria-label="Mes discussions" className="flex min-w-0 flex-1">
              {fils.map((f) => {
                const choisi = f.id === fil.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={choisi}
                    aria-label={`${nomDuFil(f).nom}${nomDuFil(f).role ? `, ${nomDuFil(f).role}` : ""}${
                      nonLus.has(f.id) ? ", message non lu" : ""
                    }`}
                    onClick={() => ouvrir(f.id)}
                    className="relative flex min-w-[76px] flex-1 flex-col items-center pb-2 transition-transform active:scale-95"
                  >
                    <span className="relative">
                      <Illu
                        nom={illuDuFil(f)}
                        taille={50}
                        priority
                        className={choisi ? "" : "opacity-60"}
                      />
                      {nonLus.has(f.id) && <Point />}
                    </span>
                    <span
                      className={`mt-1 max-w-full truncate text-[14px] leading-tight ${
                        choisi ? "font-bold text-ink" : "font-semibold text-meta"
                      }`}
                    >
                      {nomDuFil(f).nom}
                    </span>
                    {choisi && (
                      <i aria-hidden className="absolute bottom-0 left-1/2 block h-1 w-9 -translate-x-1/2 -skew-x-[18deg] bg-orange" />
                    )}
                  </button>
                );
              })}
            </div>
            {club && (
              <Link
                href="/annonces"
                aria-label={`Messages du club${club.nonLus > 0 ? `, ${club.nonLus} à lire` : ""}`}
                className="relative flex min-w-[76px] flex-col items-center border-l border-hair pb-2 transition-transform active:scale-95"
              >
                <span className="relative">
                  <Illu nom="messages-club" taille={50} priority className={club.nonLus > 0 ? "" : "opacity-60"} />
                  {club.nonLus > 0 && <Point />}
                </span>
                <span className="mt-1 text-[14px] font-semibold leading-tight text-meta">Club</span>
              </Link>
            )}
          </div>
        </div>
      )}

      <header className="mx-auto flex w-full max-w-3xl shrink-0 items-baseline gap-2 px-4 pb-1 pt-2">
        <h1 className="ed-display shrink-0 text-[22px]">{nom}</h1>
        <p className="min-w-0 truncate text-[13px] text-meta">{role ? `${role} · ${sousDuFil(fil)}` : sousDuFil(fil)}</p>
      </header>

      {charge ? (
        <p role="status" className="flex flex-1 items-center justify-center text-[14px] text-meta">
          Chargement…
        </p>
      ) : (
        // key : changer de discussion repart d'un fil propre (défilement, brouillon)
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
      )}
    </div>
  );
}

function Point() {
  return (
    <span aria-hidden className="absolute -right-1 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-card bg-orange" />
  );
}
