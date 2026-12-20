"use client";

import { Modal } from "@/components/ui/Modal";
import { PALIERS_SERIE, palierSerie, palierSuivant } from "@/lib/jeu/serie";
import { Barre } from "@/components/editorial/primitives";
import { Ballon } from "./Ballon";
import { Illu } from "./Illu";
import { useJeu } from "./Jeu";

/** La série en détail : le ballon du moment, le prochain, et les sept paliers. */
export function SerieFenetre({
  ouverte,
  onFermer,
  meilleure,
}: {
  ouverte: boolean;
  onFermer: () => void;
  meilleure: number;
}) {
  const { serie, serieFaite } = useJeu();
  const palier = palierSerie(serie);
  const suivant = palierSuivant(serie);
  return (
    <Modal open={ouverte} onClose={onFermer} title="Ta série" variant="retro">
      <div className="flex items-center gap-4">
        <Ballon jours={serie} taille={116} />
        <div className="min-w-0">
          <p className="ed-display text-[52px]">
            {serie}
            <span className="ml-1.5 text-[22px]">{serie > 1 ? "jours" : "jour"}</span>
          </p>
          <p className="mt-1 text-[14px] leading-snug text-meta">{palier.phrase}</p>
        </div>
      </div>

      {suivant && (
        <div className="mt-5">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold">Prochain ballon : {suivant.nom.toLowerCase()}</span>
            <span className="font-semibold tabular-nums text-meta">
              {serie}/{suivant.min}
            </span>
          </div>
          <Barre
            valeur={serie - palier.min}
            max={suivant.min - palier.min}
            hauteur={12}
            className="mt-2"
            label="Progression vers le prochain ballon"
          />
        </div>
      )}

      <ol className="mt-5 grid grid-cols-7 gap-1">
        {PALIERS_SERIE.map((p) => {
          const acquis = serie >= p.min;
          return (
            <li key={p.key} className="text-center">
              <Illu
                nom={p.key}
                taille={40}
                className={`mx-auto ${acquis ? "" : "opacity-30 grayscale"}`}
                alt={`${p.nom}, ${p.min} jours`}
              />
              <span className={`ed-value text-[16px] ${acquis ? "text-ink" : "text-muted"}`}>
                {p.min}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex items-start gap-3 rounded-2xl bg-paper p-3.5">
        <Illu nom="bouclier-serie" taille={44} />
        <p className="text-[14px] leading-snug text-meta">
          <strong className="text-ink">
            {serieFaite ? "Ta série est en sécurité aujourd'hui." : "Une seule action suffit aujourd'hui."}
          </strong>{" "}
          Un jour de repos, une blessure ou des vacances notées par ton coach ne la cassent pas.
        </p>
      </div>
      {meilleure > serie && (
        <p className="mt-3 text-center text-[14px] font-semibold text-meta">
          Ton record : {meilleure} jours
        </p>
      )}
    </Modal>
  );
}
