"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { levelTitle } from "@/lib/gamification";
import { DISCORD_INVITE_URL } from "@/lib/constants";
import { Tricolore } from "@/components/editorial/primitives";
import { Illu } from "./Illu";
import { useJeu } from "./Jeu";

export interface MenuInfos {
  prenom: string;
  nom: string;
  avatarUrl: string | null;
  position: string | null;
  note: number;
  annoncesNonLues: number;
  /** challenges du mois réussis / proposés (null : pas encore de challenges) */
  challenges: { faits: number; total: number } | null;
}

/** Le menu dépliant : tout ce qui ne tient pas dans les cinq onglets. */
export function MenuJoueur({
  ouvert,
  onFermer,
  infos,
}: {
  ouvert: boolean;
  onFermer: () => void;
  infos: MenuInfos;
}) {
  const { xp } = useJeu();
  const panneau = useRef<HTMLDivElement>(null);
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

  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  useEffect(() => {
    if (!ouvert || !present) return;
    const declencheur = document.activeElement as HTMLElement | null;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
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
      document.body.style.overflow = avant;
      declencheur?.focus?.({ preventScroll: true });
    };
  }, [ouvert, present]);

  async function deconnecter() {
    // `local` : cet appareil seulement (voir LogoutButton)
    await createClient().auth.signOut({ scope: "local" });
    window.location.href = "/login";
  }

  if (!present) return null;

  const entrees: { href: string; illu: string; titre: string; sous: string; badge?: string; or?: boolean }[] = [
    {
      href: "/annonces",
      illu: "messages-club",
      titre: "Messages du club",
      sous: "Ce que le staff écrit à tous les joueurs",
      badge: infos.annoncesNonLues > 0 ? String(infos.annoncesNonLues) : undefined,
    },
    {
      href: "/challenges",
      illu: "challenges",
      titre: "Challenges du mois",
      sous: "Quatre défis, beaucoup d'XP",
      badge: infos.challenges ? `${infos.challenges.faits}/${infos.challenges.total}` : undefined,
      or: true,
    },
    { href: "/challenges/records", illu: "record", titre: "Records de VPF", sous: "Les meilleures marques du centre" },
    { href: "/parametres", illu: "medaille", titre: "Mon profil", sous: "Palmarès, trophées, records" },
  ];
  const petites: { href: string; illu: string; titre: string; externe?: boolean }[] = [
    { href: "/parametres#regles", illu: "regles", titre: "Les règles" },
    { href: "/parametres#reglages", illu: "reglages", titre: "Réglages" },
    ...(DISCORD_INVITE_URL
      ? [{ href: DISCORD_INVITE_URL, illu: "equipe", titre: "Discord de l'équipe", externe: true }]
      : []),
  ];

  return createPortal(
    <div className="ed fixed inset-0 z-[60] bg-transparent">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fermer le menu"
        onClick={onFermer}
        className={`absolute inset-0 h-full w-full bg-ink/55 transition-opacity duration-200 ${entre ? "opacity-100" : "opacity-0"}`}
      />
      <div
        ref={panneau}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        className={`absolute inset-y-0 left-0 flex w-[min(87vw,370px)] flex-col overflow-y-auto overscroll-contain bg-paper pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-[8px_0_40px_rgba(10,18,48,.3)] transition-transform duration-[260ms] ease-[cubic-bezier(.22,1,.36,1)] focus:outline-none motion-reduce:transition-none ${
          entre ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="ed-nuit rounded-none px-5 pb-5 pt-[calc(env(safe-area-inset-top)+18px)]" style={{ borderRadius: 0 }}>
          <div className="flex items-start justify-between">
            <Link href="/parametres" onClick={onFermer} className="flex min-w-0 items-center gap-3.5">
              <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-warm bg-ink2">
                {infos.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={infos.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="ed-display text-[26px] text-white">
                    {infos.prenom[0] ?? ""}
                    {infos.nom[0] ?? ""}
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <span className="ed-display block truncate text-[27px] text-white">{infos.prenom}</span>
                <span className="mt-1 block text-[14px] text-white/75">
                  {[infos.position, `${levelTitle(xp.level)} · niv. ${xp.level}`].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={onFermer}
              aria-label="Fermer le menu"
              className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white active:bg-white/10"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <nav aria-label="Menu" className="flex-1 px-3 pt-3">
          <ul>
            {entrees.map((e) => (
              <li key={e.href}>
                <Link
                  href={e.href}
                  onClick={onFermer}
                  className="flex min-h-[76px] items-center gap-3.5 rounded-2xl px-2 py-2 active:bg-ink/5"
                >
                  <Illu nom={e.illu} taille={56} />
                  <span className="min-w-0 flex-1">
                    <span className="ed-value block text-[21px]">{e.titre}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-meta">{e.sous}</span>
                  </span>
                  {e.badge && (
                    <span
                      className={`ed-value flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[16px] ${
                        e.or ? "bg-or-pale text-or-encre" : "bg-orange text-white"
                      }`}
                    >
                      {e.badge}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <Tricolore className="mx-3 my-3" />
          <ul>
            {petites.map((e) => {
              const contenu = (
                <>
                  <Illu nom={e.illu} taille={34} />
                  <span className="text-[16px] font-semibold">{e.titre}</span>
                </>
              );
              const classe = "flex min-h-[50px] items-center gap-3.5 rounded-2xl px-3 active:bg-ink/5";
              return (
                <li key={e.href}>
                  {e.externe ? (
                    <a href={e.href} target="_blank" rel="noopener noreferrer" className={classe}>
                      {contenu}
                    </a>
                  ) : (
                    <Link href={e.href} onClick={onFermer} className={classe}>
                      {contenu}
                    </Link>
                  )}
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={deconnecter}
                className="flex min-h-[50px] w-full items-center gap-3.5 rounded-2xl px-3 text-left active:bg-ink/5"
              >
                <Illu nom="sortie" taille={34} />
                <span className="text-[16px] font-semibold text-meta">Se déconnecter</span>
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </div>,
    document.body
  );
}
