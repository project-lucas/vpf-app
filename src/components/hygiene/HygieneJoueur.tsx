import { Play } from "lucide-react";
import { HYGIENE_CRITERIA, HYGIENE_MAX, formatHours, type HygieneAverages } from "@/lib/hygiene";
import { AXE } from "@/lib/jeu/axes";
import { Barre, SectionHead } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { HygieneForm } from "./HygieneForm";
import { ILLU_CRITERE } from "./illustrations";
import type { HygieneLog, HygieneVideo } from "@/lib/types";

/** L'hygiène de vie dans « Ma carte » : noter sa journée, puis ses moyennes. */
export function HygieneJoueur({
  aujourdhui,
  dateLabel,
  log,
  moyennes,
  videos,
}: {
  aujourdhui: string;
  dateLabel: string;
  log: HygieneLog | null;
  moyennes: HygieneAverages;
  videos: HygieneVideo[];
}) {
  const s = moyennes.days > 1 ? "s" : "";
  return (
    <>
      <section id="ma-journee" className="scroll-mt-20">
        <SectionHead droite={log ? "Déjà notée" : "+10 XP"}>Ma journée</SectionHead>
        <p className="mb-4 mt-1 text-[14px] text-meta">
          Sommeil, eau, repas : trente secondes, le soir.
        </p>
        <HygieneForm date={aujourdhui} dateLabel={dateLabel} initial={log} />
      </section>

      {moyennes.days > 0 && (
        <section>
          <SectionHead droite={`${moyennes.days} jour${s} noté${s}`}>Mes moyennes</SectionHead>
          <div className="mt-4 flex items-center gap-4">
            <Illu nom="sommeil" taille={72} />
            <div>
              <p className="ed-display text-[46px]">{formatHours(moyennes.sleepHours)}</p>
              <p className="text-[14px] text-meta">
                de sommeil par nuit.{" "}
                {moyennes.sleepHours < 8 ? "Vise 8 h pour bien récupérer." : "Continue comme ça."}
              </p>
            </div>
          </div>
          <ul className="mt-5 space-y-3.5">
            {HYGIENE_CRITERIA.map((c) => {
              const v = moyennes.scores[c.key];
              return (
                <li key={c.key} className="flex items-center gap-3">
                  <Illu nom={ILLU_CRITERE[c.key]} taille={36} />
                  <span className="w-[92px] shrink-0 text-[14px] font-semibold">{c.label}</span>
                  <Barre valeur={v} max={HYGIENE_MAX} couleur={AXE.hygiene.couleur} label={c.label} />
                  <span className="ed-value w-9 shrink-0 text-right text-[19px]">
                    {v.toFixed(1).replace(".", ",")}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {videos.length > 0 && (
        <section>
          <SectionHead>Envoyé par ton coach</SectionHead>
          <ul className="mt-3 divide-y divide-hair">
            {videos.map((v) => (
              <li key={v.id}>
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[68px] items-center gap-3.5 py-2.5"
                >
                  <Illu nom="video" taille={48} />
                  <span className="min-w-0 flex-1">
                    <span className="ed-value block text-[18px]">{v.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-meta">
                      {v.description || v.category}
                    </span>
                  </span>
                  <Play size={18} aria-hidden className="shrink-0 text-orange" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
