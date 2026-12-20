import { Play } from "lucide-react";
import { HYGIENE_CRITERIA, HYGIENE_MAX, formatHours, type HygieneAverages } from "@/lib/hygiene";
import { AXE } from "@/lib/jeu/axes";
import { Barre } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { ILLU_CRITERE } from "./illustrations";
import type { HygieneVideo } from "@/lib/types";

// Les deux fenêtres d'hygiène de vie de « Ma carte », à côté de la saisie du
// soir (HygieneForm).

/** Sommeil et repas, en moyenne sur toutes les journées notées. */
export function MesMoyennes({ moyennes }: { moyennes: HygieneAverages }) {
  const s = moyennes.days > 1 ? "s" : "";
  return (
    <>
      <p className="-mt-2 text-[14px] text-meta">
        Sur {moyennes.days} jour{s} noté{s}.
      </p>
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
    </>
  );
}

/** Les vidéos éducatives que le coach a activées pour ce joueur. */
export function VideosCoach({ videos }: { videos: HygieneVideo[] }) {
  return (
    <ul className="-mt-2 divide-y divide-hair">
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
  );
}
