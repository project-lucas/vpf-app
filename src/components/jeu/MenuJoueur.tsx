"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X } from "lucide-react";
import { DISCORD_INVITE_URL } from "@/lib/constants";
import { tapFeedback } from "@/lib/feedback";
import { Burger } from "./Burger";
import { Illu } from "./Illu";
import { verrouillerDefilement } from "@/lib/defilement";
import { useChallenges } from "@/components/challenges/ChallengesFenetre";

export interface MenuInfos {
  initiales: string;
  avatarUrl: string | null;
  annoncesNonLues: number;
}

/** Une ligne propre à l'écran : elle ferme le menu puis agit. */
export interface MenuEntree {
  /** sans illustration : la photo du joueur (son profil) */
  illu?: string;
  /** un ou deux mots : c'est tout ce que la ligne écrit */
  titre: string;
  /** ce qui attend, et rien d'autre (jamais « fait » ni un score) */
  badge?: string;
  onChoisir: () => void;
}

/**
 * Le menu : une petite page posée par-dessus l'écran, qui se déplie depuis son
 * bouton. Une liste verticale, un dessin et un nom par ligne, sans sous-texte,
 * du plus urgent au moins urgent. Les règles, les réglages et la déconnexion
 * sont dans le profil. Le burger reste visible et referme le menu : on le
 * redessine en blanc au-dessus du voile, là où se trouve `[data-burger]`.
 */
export function MenuJoueur({
  ouvert,
  onFermer,
  infos,
  cote = "gauche",
  extras = [],
}: {
  ouvert: boolean;
  onFermer: () => void;
  infos: MenuInfos;
  cote?: "gauche" | "droite";
  extras?: MenuEntree[];
}) {
  const panneau = useRef<HTMLDivElement>(null);
  const { ouvrir: ouvrirChallenges } = useChallenges();
  // reste monté le temps de l'animation de sortie
  const [present, setPresent] = useState(false);
  const [entre, setEntre] = useState(false);

  useEffect(() => {
    if (ouvert) {
      setPresent(true);
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setEntre(true)));
      return () => cancelAnimationFrame(id);
    }
    setEntre(false);
    const id = setTimeout(() => setPresent(false), 260);
    return () => clearTimeout(id);
  }, [ouvert]);

  // centre du burger de l'écran : le panneau s'ouvre à côté, jamais dessus
  const [ancre, setAncre] = useState<{ x: number; y: number; l: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (!present) return;
    const burger = document.querySelector<HTMLElement>("[data-burger]");
    if (!burger) return;
    const mesurer = () => {
      const r = burger.getBoundingClientRect();
      setAncre({
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        l: document.documentElement.clientWidth,
        h: window.innerHeight,
      });
    };
    mesurer();
    burger.style.opacity = "0";
    window.addEventListener("resize", mesurer);
    return () => {
      burger.style.opacity = "";
      window.removeEventListener("resize", mesurer);
      setAncre(null);
    };
  }, [present]);

  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  useEffect(() => {
    if (!ouvert || !present) return;
    const declencheur = document.activeElement as HTMLElement | null;
    const liberer = verrouillerDefilement();
    panneau.current?.focus({ preventScroll: true });
    const clavier = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer.current();
      if (e.key !== "Tab" || !panneau.current) return;
      const items = [...panneau.current.querySelectorAll<HTMLElement>("a[href],button")];
      const [premier, dernier] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === premier) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener("keydown", clavier);
    return () => {
      document.removeEventListener("keydown", clavier);
      liberer();
      declencheur?.focus?.({ preventScroll: true });
    };
  }, [ouvert, present]);

  if (!present) return null;

  const lignes: (Omit<MenuEntree, "onChoisir"> & {
    onChoisir?: () => void;
    href?: string;
    externe?: boolean;
  })[] = [
    ...extras,
    { illu: "challenges", titre: "Challenges", onChoisir: ouvrirChallenges },
    {
      href: "/annonces",
      illu: "messages-club",
      titre: "Club",
      badge: infos.annoncesNonLues > 0 ? String(infos.annoncesNonLues) : undefined,
    },
    { href: "/parametres", titre: "Mon profil" },
    ...(DISCORD_INVITE_URL
      ? [{ href: DISCORD_INVITE_URL, illu: "equipe", titre: "Discord", externe: true }]
      : []),
  ];
  const aDroite = cote === "droite";
  const place = !ancre
    ? undefined
    : aDroite
      ? {
          right: Math.max(12, ancre.l - ancre.x - 34),
          bottom: ancre.h - ancre.y + 36,
          maxHeight: ancre.y - 48,
        }
      : {
          left: Math.max(12, ancre.x - 22),
          top: ancre.y + 32,
          maxHeight: ancre.h - ancre.y - 48,
        };

  return createPortal(
    <div className="ed fixed inset-0 z-[60] !bg-transparent">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fermer le menu"
        onClick={onFermer}
        className={`absolute inset-0 h-full w-full bg-ink/45 transition-opacity duration-200 ${entre ? "opacity-100" : "opacity-0"}`}
      />
      {ancre && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Fermer le menu"
          onClick={() => {
            tapFeedback();
            onFermer();
          }}
          style={{ left: ancre.x, top: ancre.y }}
          className="absolute flex h-[60px] w-[60px] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
        >
          <Burger grand={aDroite} clair={entre} />
        </button>
      )}
      <div
        ref={panneau}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        style={place}
        className={`absolute w-[min(calc(100vw-24px),264px)] overflow-y-auto overscroll-contain rounded-[28px] bg-card px-2.5 pb-3 pt-2.5 shadow-[0_18px_50px_rgba(10,18,48,.35)] transition duration-[260ms] ease-[cubic-bezier(.22,1,.36,1)] focus:outline-none motion-reduce:transition-none ${
          aDroite ? "origin-bottom-right" : "origin-top-left"
        } ${entre ? "scale-100 opacity-100" : "scale-[.6] opacity-0"}`}
      >
        <div className="flex items-center justify-between pl-3">
          <p className="ed-display text-[26px]">Menu</p>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le menu"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-meta active:bg-ink/5"
          >
            <X size={24} />
          </button>
        </div>

        <nav aria-label="Menu">
          <ul>
            {lignes.map((c) => {
              const contenu = (
                <>
                  {c.illu ? (
                    <Illu nom={c.illu} taille={44} priority />
                  ) : (
                    <span
                      aria-hidden
                      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink"
                    >
                      {infos.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL Supabase externe
                        <img src={infos.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="ed-value text-[18px] text-white">{infos.initiales}</span>
                      )}
                    </span>
                  )}
                  <span className="ed-value min-w-0 flex-1 text-[21px]">{c.titre}</span>
                  {c.badge && (
                    <span className="ed-value flex h-6 min-w-6 items-center justify-center rounded-full bg-orange px-1.5 text-[15px] leading-none text-white">
                      {c.badge}
                    </span>
                  )}
                </>
              );
              const classe =
                "flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl px-2.5 text-left active:bg-ink/5";
              return (
                <li key={c.titre}>
                  {!c.href ? (
                    <button
                      type="button"
                      onClick={() => {
                        onFermer();
                        c.onChoisir?.();
                      }}
                      className={classe}
                    >
                      {contenu}
                    </button>
                  ) : c.externe ? (
                    <a href={c.href} target="_blank" rel="noopener noreferrer" onClick={onFermer} className={classe}>
                      {contenu}
                    </a>
                  ) : (
                    <Link href={c.href} onClick={onFermer} className={classe}>
                      {contenu}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>,
    document.body
  );
}
