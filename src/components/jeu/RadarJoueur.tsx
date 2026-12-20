"use client";

import Link from "next/link";
import { AXE, AXES, sousAxes, type AxeKey } from "@/lib/jeu/axes";
import { niveauFaible, type NiveauAxe, type Niveaux } from "@/lib/jeu/niveaux";
import { Barre } from "@/components/editorial/primitives";
import { Illu } from "./Illu";
import { RadarDessin, type PointRadar } from "./RadarDessin";

const avance = (n: { levelXp: number; levelTarget: number }) => n.levelXp / n.levelTarget;

/** Les pointes du radar : le niveau de chacun des six domaines. */
export function pointesNiveaux(niveaux: Niveaux, etiquettes?: Partial<Record<AxeKey, string>>): PointRadar[] {
  return AXES.map((a) => {
    const n = niveaux.find((x) => x.key === a.key)!;
    return {
      key: a.key,
      label: a.court,
      illu: a.illu,
      couleur: a.couleur,
      encre: a.encre,
      niveau: n.level,
      avance: avance(n),
      etiquette: etiquettes?.[a.key],
    };
  });
}

/** Les six domaines et leur niveau ; toucher l'un d'eux ouvre son détail. */
export function RadarJoueur({ niveaux, onChoisir }: { niveaux: Niveaux; onChoisir: (axe: AxeKey) => void }) {
  const faible = niveauFaible(niveaux);
  // au tout début, aucun domaine n'est en retard sur les autres
  const etiquettes = niveaux.some((n) => n.xp > 0) ? { [faible.key]: "à monter" } : undefined;
  return (
    <section aria-label="Mes niveaux dans les six domaines" className="pb-2 pt-[clamp(12px,calc(7dvh-28px),34px)]">
      <RadarDessin
        titre="Mes niveaux"
        points={pointesNiveaux(niveaux, etiquettes)}
        onChoisir={(k) => onChoisir(k as AxeKey)}
        // la carte et le radar tiennent ensemble sur l'écran du téléphone
        largeur="clamp(280px, calc(100dvh - 430px - env(safe-area-inset-top) - env(safe-area-inset-bottom)), 400px)"
      />
    </section>
  );
}

/** Où aller pour faire monter un domaine. */
const ACTION: Record<AxeKey, { href: string; label: string }> = {
  technique: { href: "/seances", label: "Voir mes séances basket" },
  physique: { href: "/seances", label: "Voir mes séances physiques" },
  prevention: { href: "/seances", label: "Faire une routine" },
  hygiene: { href: "/planning", label: "Cocher mon planning" },
  scolaire: { href: "/planning", label: "Pointer ma révision" },
  mental: { href: "/planning#quetes", label: "Voir mes quêtes" },
};

/**
 * Un domaine ouvert (dans une fenêtre) : son niveau, ce qui manque pour le
 * suivant, le radar de ses sous-domaines et ce qui les fait monter.
 */
export function DetailDomaine({
  niveau,
  position,
  onNoterJournee,
  onChoisir,
}: {
  niveau: NiveauAxe;
  position: string | null;
  /** offre formation : l'hygiène se note tout de suite, dans « Ma journée » */
  onNoterJournee?: () => void;
  onChoisir: (axe: AxeKey) => void;
}) {
  const infos = AXE[niveau.key];
  const de = (cle: string) => niveau.sous.find((s) => s.key === cle)!;
  const action = ACTION[niveau.key];
  return (
    <div>
      <div className="flex items-center gap-4">
        <Illu nom={infos.illu} taille={64} />
        <div className="min-w-0 flex-1">
          <p className="ed-display text-[34px]" style={{ color: infos.encre }}>
            Niveau {niveau.level}
          </p>
          <Barre
            valeur={niveau.levelXp}
            max={niveau.levelTarget}
            couleur={infos.couleur}
            label={`Avance vers le niveau ${niveau.level + 1}`}
            className="mt-2"
          />
          <p className="mt-1.5 text-[13px] font-semibold tabular-nums text-meta">
            Encore {niveau.levelTarget - niveau.levelXp} XP avant le niveau {niveau.level + 1}
          </p>
        </div>
      </div>

      <div className="pb-5 pt-10">
        <RadarDessin
          key={niveau.key}
          titre={infos.label}
          largeur="270px"
          // le radar garde l'ordre fixe des pointes ; la liste met le poste en tête
          points={infos.sous.map((s) => ({
            key: s.key,
            label: s.label,
            illu: s.illu,
            couleur: infos.couleur,
            encre: infos.encre,
            niveau: de(s.key).level,
            avance: avance(de(s.key)),
            etiquette: de(s.key).poste ? "ton poste" : undefined,
          }))}
        />
      </div>

      <h3 className="ed-value mt-3 text-[18px]">Ce qui le fait monter</h3>
      <ul className="mt-1 divide-y divide-hair">
        {sousAxes(niveau.key, position).map((s) => (
          <li key={s.key} className="flex min-h-[44px] items-center gap-3 py-1.5 text-[14px] leading-snug">
            <Illu nom={s.illu} taille={30} />
            <span className="min-w-0 flex-1">
              <strong>{s.label}</strong> : {s.aide.charAt(0).toLowerCase() + s.aide.slice(1)}
            </span>
          </li>
        ))}
      </ul>

      {onNoterJournee && niveau.key === "hygiene" ? (
        <button type="button" onClick={onNoterJournee} className="ed-btn ed-btn-rouge mt-4 w-full">
          Noter ma journée
        </button>
      ) : (
        <Link href={action.href} className="ed-btn ed-btn-rouge mt-4 w-full">
          {action.label}
        </Link>
      )}

      <div className="-mx-1 mt-4 flex justify-between" role="group" aria-label="Autres domaines">
        {AXES.map((a) => (
          <button
            key={a.key}
            type="button"
            aria-pressed={a.key === niveau.key}
            aria-label={a.label}
            onClick={() => onChoisir(a.key)}
            className="flex min-h-[48px] flex-1 flex-col items-center justify-center"
          >
            <Illu nom={a.illu} taille={34} className={a.key === niveau.key ? "" : "opacity-45"} />
            <i
              aria-hidden
              className="mt-1 block h-1 w-6 -skew-x-[18deg]"
              style={{ background: a.key === niveau.key ? a.couleur : "transparent" }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
