"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { tapFeedback } from "@/lib/feedback";
import { AXE, AXES, sousAxes, type AxeKey } from "@/lib/jeu/axes";
import type { Radar } from "@/lib/jeu/radar";
import { Barre, SectionHead } from "@/components/editorial/primitives";
import { Illu } from "./Illu";
import { RadarDessin, type PointRadar } from "./RadarDessin";

/** Où aller pour faire monter un domaine. */
const ACTION: Record<AxeKey, { href: string; label: string }> = {
  technique: { href: "/seances", label: "Voir mes séances basket" },
  physique: { href: "/seances", label: "Voir mes séances physiques" },
  prevention: { href: "/seances", label: "Faire une routine" },
  hygiene: { href: "/carte#ma-journee", label: "Noter ma journée" },
  scolaire: { href: "/planning", label: "Pointer ma révision" },
  mental: { href: "/planning", label: "Boucler ma journée" },
};

function Tendance({ valeur }: { valeur: number }) {
  if (valeur === 0) return <span className="text-[13px] font-semibold text-meta">stable</span>;
  const monte = valeur > 0;
  return (
    <span className={`ed-value text-[17px] ${monte ? "text-success" : "text-danger"}`}>
      {monte ? "▲" : "▼"} {Math.abs(valeur)}
      <span className="sr-only"> en une semaine</span>
    </span>
  );
}

/** Les six axes ; toucher l'un d'eux ouvre son propre radar. */
export function RadarJoueur({
  radar,
  position,
  hygieneOuverte,
  axeInitial = null,
}: {
  radar: Radar;
  position: string | null;
  /** la saisie du soir est dans l'offre du joueur */
  hygieneOuverte: boolean;
  axeInitial?: AxeKey | null;
}) {
  const [axe, setAxe] = useState<AxeKey | null>(axeInitial);
  const score = (k: AxeKey) => radar.axes.find((a) => a.key === k)!;

  const section = useRef<HTMLElement>(null);

  const choisir = (k: string | null) => {
    tapFeedback();
    setAxe(k as AxeKey | null);
    // le détail s'ouvre à la place du radar : on remonte sur son titre s'il est
    // passé sous la barre du haut
    const haut = section.current?.getBoundingClientRect().top ?? 100;
    if (haut < 76) window.scrollBy({ top: haut - 84, behavior: "smooth" });
  };

  if (!axe) {
    const points: PointRadar[] = AXES.map((a) => {
      const s = score(a.key);
      return {
        key: a.key,
        label: a.court,
        illu: a.illu,
        couleur: a.couleur,
        encre: a.encre,
        score: s.score,
        avant: s.score - s.tendance,
      };
    });
    const faible = [...radar.axes].sort((a, b) => a.score - b.score)[0];
    const cible = AXE[faible.key];
    return (
      <section ref={section} aria-label="Mon profil en six domaines">
        <SectionHead droite="6 dernières semaines">Mon profil</SectionHead>
        <p className="mt-1 text-[14px] text-meta">
          Le travail que tu fournis. Touche un domaine pour l&apos;ouvrir.
        </p>
        <div className="pb-4 pt-7">
          <RadarDessin points={points} onChoisir={choisir} titre="Mon profil" />
        </div>
        <button
          type="button"
          onClick={() => choisir(faible.key)}
          className="mt-4 flex w-full items-center gap-3.5 rounded-[22px] px-4 py-3 text-left"
          style={{ background: cible.pale }}
        >
          <Illu nom={cible.illu} taille={58} />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold" style={{ color: cible.encre }}>
              Ton levier cette semaine
            </span>
            <span className="ed-value mt-0.5 block text-[23px]">{cible.label}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-meta">{cible.phrase}</span>
          </span>
          <span className="ed-value text-[30px]" style={{ color: cible.encre }}>
            {faible.score}
          </span>
        </button>
      </section>
    );
  }

  const infos = AXE[axe];
  const mesure = score(axe);
  const sous = sousAxes(axe, position).map((s) => ({
    ...s,
    ...mesure.sous.find((m) => m.key === s.key)!,
  }));
  // le radar garde l'ordre fixe des pointes ; la liste met le poste en tête
  const pointes: PointRadar[] = infos.sous.map((s) => {
    const m = mesure.sous.find((x) => x.key === s.key)!;
    return {
      key: s.key,
      label: s.label,
      illu: s.illu,
      couleur: infos.couleur,
      encre: infos.encre,
      score: m.score,
      etiquette: m.poste ? "ton poste" : undefined,
    };
  });
  const action = ACTION[axe];

  return (
    <section ref={section} key={axe} aria-label={`Détail : ${infos.label}`} className="animate-rise-in">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => choisir(null)}
          aria-label="Revenir aux six domaines"
          className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl active:bg-ink/5"
        >
          <ChevronLeft size={26} strokeWidth={2.6} />
        </button>
        <h2 className="ed-display min-w-0 flex-1 text-[28px]">{infos.label}</h2>
        <Tendance valeur={mesure.tendance} />
        <span className="ed-display text-[44px]" style={{ color: infos.encre }}>
          {mesure.score}
        </span>
      </div>
      <p className="mt-1 text-[14px] text-meta">{infos.phrase}</p>

      <div className="pb-5 pt-8">
        <RadarDessin points={pointes} titre={infos.label} />
      </div>

      <ul className="mt-3 space-y-3.5">
        {sous.map((s) => (
          <li key={s.key} className="flex items-center gap-3">
            <Illu nom={s.illu} taille={40} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="ed-value text-[18px]">{s.label}</span>
                <span className="ed-value text-[20px]" style={{ color: infos.encre }}>
                  {s.score}
                </span>
              </div>
              <Barre valeur={s.score} max={99} couleur={infos.couleur} className="mt-1" label={s.label} />
              <p className="mt-1 text-[13px] leading-snug text-meta">{s.aide}</p>
            </div>
          </li>
        ))}
      </ul>

      {(axe !== "hygiene" || hygieneOuverte) && (
        <Link href={action.href} className="ed-btn ed-btn-rouge mt-5 w-full">
          {action.label}
        </Link>
      )}

      <div className="mt-5 flex justify-between gap-1" role="group" aria-label="Autres domaines">
        {AXES.map((a) => (
          <button
            key={a.key}
            type="button"
            aria-pressed={a.key === axe}
            aria-label={a.label}
            onClick={() => choisir(a.key)}
            className="flex min-h-[52px] flex-1 flex-col items-center justify-center"
          >
            <Illu nom={a.illu} taille={38} className={a.key === axe ? "" : "opacity-45"} />
            <i
              aria-hidden
              className="mt-1 block h-1 w-6 -skew-x-[18deg]"
              style={{ background: a.key === axe ? a.couleur : "transparent" }}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
