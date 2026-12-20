import { XP_VALUES } from "@/lib/gamification";
import { CIBLE_COFFRE, XP_QUETES } from "@/lib/jeu/quetes";
import { XP_TENTATIVE } from "@/lib/jeu/challenges";
import { Illu } from "@/components/jeu/Illu";

const GAINS = [
  { illu: "planning", texte: "Une action du planning cochée", ou: "son domaine", xp: `${XP_VALUES.eventDone}` },
  { illu: "hygiene", texte: "Dormir, repas, hydratation cochés", ou: "Hygiène", xp: `${XP_VALUES.routineDone}` },
  { illu: "regularite", texte: "Ta première action cochée du jour", ou: "Mental : la régularité", xp: `${XP_VALUES.activeDay}` },
  { illu: "programme", texte: "Une séance terminée", ou: "Technique, Physique ou Prévention", xp: `${XP_VALUES.sessionDone}` },
  { illu: "match", texte: "Une feuille de match remplie", ou: "Technique", xp: `${XP_VALUES.match}` },
  { illu: "hygiene", texte: "Une journée notée (sommeil, repas)", ou: "Hygiène", xp: `${XP_VALUES.hygiene}` },
  { illu: "bilan", texte: "Le bilan de la semaine envoyé", ou: "Mental", xp: `${XP_VALUES.bilan}` },
  { illu: "parchemin", texte: "Les trois quêtes du jour", ou: "Mental", xp: `${XP_QUETES}` },
  { illu: "coffre-ferme", texte: `Le coffre, après ${CIBLE_COFFRE} jours de quêtes`, ou: "Mental", xp: "50 à 120" },
  { illu: "challenges", texte: "Un challenge du mois tenté", ou: "Technique, Physique ou Mental", xp: `${XP_TENTATIVE}` },
  { illu: "medaille", texte: "Un challenge du mois réussi", ou: "Technique, Physique ou Mental", xp: "150 à 200" },
];

/** Comment marche le jeu, et les règles du service. */
export function RulesCard() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[15px] leading-relaxed">
          Chaque XP gagnée va dans l&apos;un de tes six domaines et le fait monter de niveau. Un niveau ne
          redescend jamais. Ta note, elle, regarde tes six dernières semaines. Un jour de repos prévu ne
          casse pas ta série.
        </p>
        <ul className="mt-3 divide-y divide-hair">
          {GAINS.map((g) => (
            <li key={g.texte} className="flex min-h-[54px] items-center gap-3 py-2">
              <Illu nom={g.illu} taille={36} />
              <span className="min-w-0 flex-1 text-[15px] leading-snug">
                {g.texte}
                <span className="block text-[13px] text-meta">{g.ou}</span>
              </span>
              <span className="ed-value shrink-0 text-[18px] text-or-encre">+{g.xp} XP</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-[16px] font-bold">Avec ton coach</h3>
        <ul className="mt-2 space-y-2 text-[15px] leading-relaxed">
          <li>Une visio par mois au maximum avec ton coach référent. Demande-la lui directement.</li>
          <li>Ton coach peut aussi ajuster ta fiche et ton objectif de saison.</li>
        </ul>
      </div>
    </div>
  );
}
