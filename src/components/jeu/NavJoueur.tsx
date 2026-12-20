"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getNavUnreadFlag } from "@/app/actions/messages";
import { Illu } from "./Illu";

const ONGLETS = [
  { href: "/seances", label: "Programme", illu: "programme" },
  { href: "/planning", label: "Planning", illu: "planning" },
  { href: "/carte", label: "Ma carte", illu: "carte" },
  { href: "/dashboard", label: "Stats", illu: "stats" },
  { href: "/messages", label: "Messages", illu: "messages" },
];

const GUET_MS = 30_000;

/** La navigation du joueur : cinq illustrations posées sur la barre, sans cadre. */
export function NavJoueur({ nonLu }: { nonLu: boolean }) {
  const pathname = usePathname();
  // la valeur du serveur fait foi jusqu'à la première mesure (cf. BottomNav)
  const [vivant, setVivant] = useState<boolean | null>(null);
  useEffect(() => {
    setVivant(null);
    const mesurer = async () => setVivant(await getNavUnreadFlag());
    const id = setInterval(() => void mesurer(), GUET_MS);
    const focus = () => void mesurer();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", focus);
    };
  }, [pathname]);

  // une discussion ouverte prend tout l'écran
  if (pathname.startsWith("/messages/")) return null;

  return (
    <nav
      aria-label="Navigation principale"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t-2 border-bord bg-card"
    >
      <div className="mx-auto flex max-w-3xl items-stretch px-1">
        {ONGLETS.map((o) => {
          const actif = pathname === o.href || pathname.startsWith(`${o.href}/`);
          const pastille = o.href === "/messages" && (vivant ?? nonLu);
          return (
            <Link
              key={o.href}
              href={o.href}
              aria-current={actif ? "page" : undefined}
              className="group relative flex min-w-0 flex-1 flex-col items-center pb-1.5 pt-1.5"
            >
              {actif && (
                <span aria-hidden className="absolute -top-[2px] h-1 w-10 -skew-x-[18deg] bg-orange" />
              )}
              <span className="relative">
                <Illu
                  nom={o.illu}
                  taille={38}
                  priority
                  className={`transition-transform duration-200 ease-[cubic-bezier(.3,1.6,.6,1)] group-active:scale-90 ${
                    actif ? "-translate-y-0.5 scale-110" : "opacity-70 saturate-[.65]"
                  }`}
                />
                {pastille && (
                  <span
                    aria-label="Message non lu"
                    className="absolute -right-1 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-card bg-orange"
                  />
                )}
              </span>
              <span
                className={`mt-0.5 w-full truncate text-center text-[11px] font-bold ${
                  actif ? "text-ink" : "text-meta"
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
