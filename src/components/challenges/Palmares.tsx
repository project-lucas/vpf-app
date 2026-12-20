import Link from "next/link";
import { KIND_LABELS } from "@/lib/jeu/catalogue-challenges";
import { chiffre, type EtatChallenge } from "@/lib/jeu/challenges";
import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";

const nomMois = (iso: string) =>
  new Date(`${iso.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Tous les challenges tentés ou réussis, mois par mois. */
export function Palmares({ etats }: { etats: EtatChallenge[] }) {
  const faits = etats.filter((e) => e.meilleur !== null && (e.reussi || !e.challenge.metric));
  if (faits.length === 0) {
    return (
      <div className="mt-3 flex items-center gap-4">
        <Illu nom="medaille" taille={84} className="opacity-35 grayscale" />
        <div>
          <p className="text-[15px] leading-relaxed text-meta">
            Tes challenges réussis s&apos;afficheront ici, avec ton score.
          </p>
          <Link
            href="/challenges"
            className="mt-1 inline-flex min-h-11 items-center text-[15px] font-semibold underline decoration-bord decoration-2 underline-offset-4"
          >
            Voir ceux du mois
          </Link>
        </div>
      </div>
    );
  }
  const mois = [...new Set(faits.map((e) => e.challenge.month.slice(0, 7)))];
  return (
    <div className="mt-3 space-y-5">
      {mois.map((m) => (
        <div key={m}>
          <h3 className="text-[14px] font-semibold text-meta first-letter:uppercase">{nomMois(m)}</h3>
          <ul className="divide-y divide-hair">
            {faits
              .filter((e) => e.challenge.month.slice(0, 7) === m)
              .map((e) => (
                <li key={e.challenge.id} className="flex items-center gap-3.5 py-3">
                  <Illu nom={e.challenge.illustration} taille={52} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-bold leading-tight">{e.challenge.title}</p>
                    <p className="mt-0.5 text-[14px] text-meta">
                      {KIND_LABELS[e.challenge.kind]} ·{" "}
                      {e.reussi ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-or-encre">
                          réussi <CheckIcon size={13} />
                        </span>
                      ) : (
                        `cible à ${chiffre(e.challenge.target)}`
                      )}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className={`ed-display block text-[30px] ${e.reussi ? "" : "text-meta"}`}>
                      {chiffre(e.meilleur!)}
                    </span>
                    <span className="text-[13px] text-meta">{e.challenge.unit}</span>
                  </p>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
