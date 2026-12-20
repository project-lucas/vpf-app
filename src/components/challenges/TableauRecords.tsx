import { formatDateFr } from "@/lib/dates";
import { chiffre, type LigneRecord } from "@/lib/jeu/challenges";
import { Illu } from "@/components/jeu/Illu";

/** Une ligne par épreuve : la marque du centre, qui la tient, et la mienne. */
export function TableauRecords({ lignes }: { lignes: LigneRecord[] }) {
  return (
    <ul className="divide-y divide-hair">
      {lignes.map((l) => {
        const { vpf, moi } = l;
        return (
          <li key={l.slug} className="flex items-center gap-4 py-4">
            <Illu nom={l.illu} taille={60} />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-bold leading-tight">{l.label}</p>
              <p className="mt-1 text-[14px] leading-snug text-meta">
                {vpf
                  ? vpf.moi
                    ? `C'est toi, depuis le ${formatDateFr(vpf.le)}`
                    : `${vpf.prenom} ${vpf.initiale}., ${formatDateFr(vpf.le)}`
                  : "Personne encore : la place est libre"}
              </p>
              {moi && !vpf?.moi && (
                <p className="mt-0.5 text-[14px] leading-snug">
                  Toi : <b>{chiffre(moi.valeur)}</b>
                  {vpf && vpf.valeur !== moi.valeur && (
                    <span className="text-meta">, à {chiffre(Math.abs(vpf.valeur - moi.valeur))} du record</span>
                  )}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className={`ed-display text-[40px] ${vpf?.moi ? "text-or-encre" : ""}`}>
                {vpf ? chiffre(vpf.valeur) : "0"}
              </p>
              {vpf?.moi && <p className="text-[13px] font-semibold text-or-encre">Ton record</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
