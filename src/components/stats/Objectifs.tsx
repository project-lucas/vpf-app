import { formatDateFr } from "@/lib/dates";
import type { PlayerGoal } from "@/lib/types";
import { Barre } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";

export const objectifAtteint = (g: PlayerGoal) =>
  g.achieved_at !== null || g.current_value >= g.target_value;

/** Les objectifs fixés par le coach, chacun avec sa barre ; ceux qui restent à
 *  atteindre d'abord. S'ouvre depuis Ma carte. */
export function Objectifs({ liste }: { liste: PlayerGoal[] }) {
  const tries = [...liste].sort((a, b) => Number(objectifAtteint(a)) - Number(objectifAtteint(b)));
  return (
    <ul className="space-y-4">
      {tries.map((g) => (
        <li key={g.id} className="flex items-center gap-3">
          <Illu nom={objectifAtteint(g) ? "medaille" : "objectif"} taille={46} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[15px] font-semibold leading-tight">{g.title}</p>
              <p className="ed-value shrink-0 text-[18px]">
                {g.current_value}/{g.target_value}
                {g.unit && <span className="ml-1 text-meta">{g.unit}</span>}
              </p>
            </div>
            <Barre
              className="mt-2"
              valeur={g.current_value}
              max={g.target_value}
              couleur={objectifAtteint(g) ? "var(--color-warm)" : "var(--color-ink)"}
              label={g.title}
            />
            {g.deadline && !objectifAtteint(g) && (
              <p className="mt-1 text-[13px] text-meta">Avant le {formatDateFr(g.deadline)}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
