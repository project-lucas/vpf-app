"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KIND_LABELS } from "@/lib/jeu/catalogue-challenges";
import { chiffre, type EtatChallenge } from "@/lib/jeu/challenges";
import type { Participation } from "@/lib/jeu/records";
import type { MatchRecords } from "@/lib/gamification";
import { ouvreFeedback } from "@/lib/feedback";
import { Barre } from "@/components/editorial/primitives";
import { CheckIcon } from "@/components/icons";
import { Illu } from "@/components/jeu/Illu";
import { FeuilleMatch } from "@/components/match/FeuilleMatch";
import { Modal } from "@/components/ui/Modal";
import { SaisieEssai } from "./SaisieEssai";

const ORDRE = ["physique", "technique", "match", "libre"];
const ANCRE = "#challenges";

export interface DonneesChallenges {
  /** « décembre » */
  mois: string;
  joursRestants: number;
  /** les challenges du mois en cours */
  challenges: EtatChallenge[];
  participation: Record<string, Participation>;
  recordsMatch: MatchRecords;
}

interface Contexte {
  ouvrir: () => void;
  /** challenges du mois encore à réussir */
  restants: number;
}

const Ctx = createContext<Contexte>({ ouvrir: () => {}, restants: 0 });

/** Hors de la coque joueur (aperçu staff), la fenêtre n'existe pas. */
export const useChallenges = () => useContext(Ctx);

/**
 * Les challenges du mois dans une fenêtre, ouvrable de partout sans quitter
 * l'écran : icône de Ma carte, menu, quête du jour, ou un lien `…#challenges`
 * (les anciennes notifications vers `/challenges` y sont renvoyées).
 */
export function ChallengesProvider({
  donnees,
  children,
}: {
  donnees: DonneesChallenges;
  children: ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [essai, setEssai] = useState<string | null>(null);
  const [feuille, setFeuille] = useState(false);
  const pathname = usePathname();

  const ouvrir = useCallback(() => {
    ouvreFeedback();
    setOuvert(true);
  }, []);

  // l'ancre est retirée une fois lue, sinon un retour arrière rouvrirait la fenêtre
  useEffect(() => {
    const lire = () => {
      if (window.location.hash !== ANCRE) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setOuvert(true);
    };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, [pathname]);

  const liste = useMemo(
    () =>
      [...donnees.challenges].sort(
        (a, b) => ORDRE.indexOf(a.challenge.kind) - ORDRE.indexOf(b.challenge.kind)
      ),
    [donnees.challenges]
  );
  const valeur = useMemo(
    () => ({ ouvrir, restants: liste.filter((c) => !c.reussi).length }),
    [ouvrir, liste]
  );
  const enEssai = liste.find((c) => c.challenge.id === essai);
  const { mois } = donnees;

  return (
    <Ctx.Provider value={valeur}>
      {children}
      <Modal
        open={ouvert}
        onClose={() => setOuvert(false)}
        title={`Challenges ${/^[aeiouâéèo]/i.test(mois) ? "d'" : "de "}${mois}`}
        variant="retro"
      >
        <ListeChallenges
          liste={liste}
          joursRestants={donnees.joursRestants}
          participation={donnees.participation}
          onTenter={(e) => {
            // une fenêtre à la fois : la liste laisse la place à la saisie
            setOuvert(false);
            if (e.challenge.metric) setFeuille(true);
            else setEssai(e.challenge.id);
          }}
          onPartir={() => setOuvert(false)}
        />
      </Modal>
      {enEssai && (
        <SaisieEssai key={enEssai.challenge.id} etat={enEssai} onFermer={() => setEssai(null)} />
      )}
      <FeuilleMatch open={feuille} onClose={() => setFeuille(false)} records={donnees.recordsMatch} />
    </Ctx.Provider>
  );
}

function ListeChallenges({
  liste,
  joursRestants,
  participation,
  onTenter,
  onPartir,
}: {
  liste: EtatChallenge[];
  joursRestants: number;
  participation: Record<string, Participation>;
  onTenter: (e: EtatChallenge) => void;
  onPartir: () => void;
}) {
  const [detail, setDetail] = useState<string | null>(null);
  const reussis = liste.filter((c) => c.reussi).length;
  const gagne = liste.reduce((t, c) => t + c.xp, 0);
  const enJeu = liste.reduce((t, c) => t + c.challenge.xp, 0);

  if (liste.length === 0) {
    return (
      <div className="flex flex-col items-center pb-2 text-center">
        <Illu nom="challenges" taille={120} />
        <p className="ed-display mt-4 text-[26px]">Ça se prépare</p>
        <p className="mt-2 max-w-[18rem] text-[15px] leading-relaxed text-meta">
          Les quatre challenges du mois arrivent bientôt : un physique, un technique, un en match et
          un hors terrain.
        </p>
      </div>
    );
  }

  return (
    <div className="-mt-2">
      <div className="flex items-baseline justify-between gap-3 text-[14px] text-meta">
        <p>
          <strong className="text-ink">
            {reussis}/{liste.length} réussi{reussis > 1 ? "s" : ""}
          </strong>
        </p>
        <p className="shrink-0">
          <strong className="text-or-encre">{gagne} XP gagnés</strong> sur {enJeu}
        </p>
      </div>
      <Barre className="mt-2" valeur={gagne} max={enJeu} hauteur={10} label="XP gagnés sur les challenges du mois" />
      <p className="mt-1.5 text-[13px] text-meta">
        {joursRestants > 1 ? `Encore ${joursRestants} jours pour les réussir` : "C'est le dernier jour du mois"}
      </p>

      <ul className="mt-2 divide-y divide-hair">
        {liste.map((e) => {
          const { challenge: c, meilleur, reussi, ancien } = e;
          const ouvert = detail === c.id;
          const p = participation[c.id];
          return (
            <li key={c.id} className="py-2.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDetail(ouvert ? null : c.id)}
                  aria-expanded={ouvert}
                  className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Illu nom={c.illustration} taille={54} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-meta">
                      {KIND_LABELS[c.kind]} · <span className="text-or-encre">+{c.xp} XP</span>
                    </span>
                    <span className="ed-value mt-0.5 block text-[18px] leading-[1.05]">{c.title}</span>
                    <span className="mt-1 block text-[13px] text-meta">
                      {reussi ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-or-encre">
                          <CheckIcon size={13} /> Réussi : {chiffre(meilleur!)} {c.unit}
                        </span>
                      ) : meilleur === null ? (
                        `Cible : ${chiffre(c.target)} ${c.unit}`
                      ) : (
                        <>
                          <strong className="text-ink">{chiffre(meilleur)}</strong> / {chiffre(c.target)} {c.unit}
                        </>
                      )}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onTenter(e)}
                  className={`ed-btn shrink-0 !px-3.5 !py-3 !text-[16px] ${
                    reussi ? "ed-btn-clair" : meilleur === null ? "ed-btn-rouge" : ""
                  }`}
                >
                  {c.metric ? "Feuille" : reussi ? "Mieux" : meilleur === null ? "Tenter" : "Réessayer"}
                </button>
              </div>
              {meilleur !== null && !reussi && c.higher_is_better && (
                <Barre className="mt-1.5" valeur={meilleur} max={c.target} couleur="var(--color-ink)" hauteur={6} label={c.title} />
              )}
              {ouvert && (
                <p className="mt-2 text-[14px] leading-relaxed text-meta">
                  {c.description}
                  {ancien !== null && ` La dernière fois : ${chiffre(ancien)} ${c.unit}.`}
                  {p && p.participants > 0 &&
                    ` ${p.participants} joueur${p.participants > 1 ? "s l'ont" : " l'a"} tenté, ${p.reussites} réussi${p.reussites > 1 ? "s" : ""}.`}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-1 grid grid-cols-2 gap-2.5 border-t border-hair pt-3">
        <Link href="/dashboard?vue=challenges" onClick={onPartir} className="ed-btn ed-btn-clair !px-2 !py-3 !text-[16px]">
          Mon historique
        </Link>
        <Link href="/challenges/records" onClick={onPartir} className="ed-btn ed-btn-clair !px-2 !py-3 !text-[16px]">
          Records VPF
        </Link>
      </div>
    </div>
  );
}
