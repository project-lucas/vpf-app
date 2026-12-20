"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getNavUnreadFlag } from "@/app/actions/messages";
import { navFeedback } from "@/lib/feedback";
import { Illu } from "./Illu";
import { ONGLET_CARTE_ID } from "./Jeu";

const ONGLETS = [
  { href: "/carte", label: "Ma carte", illu: "carte" },
  { href: "/seances", label: "Programme", illu: "programme" },
  { href: "/planning", label: "Planning", illu: "planning" },
  { href: "/dashboard", label: "Stats", illu: "stats" },
  { href: "/messages", label: "Messages", illu: "messages" },
];

const GUET_MS = 30_000;

/**
 * La navigation du joueur : cinq illustrations posées sur la barre, toutes en
 * pleine couleur. L'onglet touché s'élargit, son dessin grandit, et lui seul
 * écrit son nom ; celui des autres reste lu par les lecteurs d'écran.
 */
export function NavJoueur({ nonLu }: { nonLu: boolean }) {
  const pathname = usePathname();
  // la valeur du serveur fait foi jusqu'à la première mesure (cf. BottomNav)
  const [vivant, setVivant] = useState<boolean | null>(null);
  // l'onglet grandit sous le doigt, sans attendre que la page soit chargée
  const [vise, setVise] = useState<string | null>(null);
  useEffect(() => {
    setVivant(null);
    setVise(null);
    const mesurer = async () => setVivant(await getNavUnreadFlag());
    const id = setInterval(() => void mesurer(), GUET_MS);
    const focus = () => void mesurer();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", focus);
    };
  }, [pathname]);

  return (
    <nav
      aria-label="Navigation principale"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t-2 border-bord bg-card"
    >
      <div className="mx-auto flex h-16 max-w-3xl items-stretch px-1">
        {ONGLETS.map((o) => {
          const actif = vise
            ? vise === o.href
            : pathname === o.href || pathname.startsWith(`${o.href}/`);
          const pastille = o.href === "/messages" && (vivant ?? nonLu);
          return (
            <Link
              key={o.href}
              href={o.href}
              onNavigate={() => {
                setVise(o.href);
                navFeedback();
              }}
              aria-current={actif ? "page" : undefined}
              aria-label={pastille ? `${o.label}, message non lu` : o.label}
              className={`group relative flex min-w-0 basis-0 items-center justify-center transition-[flex-grow] duration-300 ease-[cubic-bezier(.3,1.3,.6,1)] motion-reduce:transition-none ${
                actif ? "grow-[1.7]" : "grow"
              }`}
            >
              {/* l'onglet lui-même : il dépasse de la barre, trait rouge sur son bord */}
              <span
                aria-hidden
                className={`absolute inset-x-0 -bottom-[env(safe-area-inset-bottom)] -top-3 origin-bottom rounded-t-2xl border-2 border-b-0 border-bord bg-card transition duration-200 motion-reduce:transition-none ${
                  actif ? "opacity-100" : "scale-y-90 opacity-0"
                }`}
              >
                <span className="absolute -top-[2px] left-1/2 h-1 w-9 -translate-x-1/2 -skew-x-[18deg] bg-orange" />
              </span>
              <span
                id={o.href === "/carte" ? ONGLET_CARTE_ID : undefined}
                className={`relative transition-transform duration-300 ease-[cubic-bezier(.3,1.6,.6,1)] motion-reduce:transition-none ${
                  actif ? "-translate-y-2.5 scale-[1.2]" : "group-active:scale-90"
                }`}
              >
                <Illu nom={o.illu} taille={40} priority />
                {pastille && (
                  <span
                    aria-hidden
                    className="absolute -right-1 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-card bg-orange"
                  />
                )}
              </span>
              <span
                className={`absolute inset-x-0 bottom-1 text-center text-[13px] font-bold leading-4 text-ink transition-opacity duration-200 ${
                  actif ? "opacity-100" : "opacity-0"
                }`}
              >
                {o.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
