import { XP_VALUES } from "@/lib/gamification";
import { CIBLE_COFFRE, XP_QUETES } from "@/lib/jeu/quetes";
import { Illu } from "@/components/jeu/Illu";

const GAINS = [
  { illu: "planning", texte: "Une action du planning cochée", xp: `${XP_VALUES.eventDone}` },
  { illu: "programme", texte: "Une séance terminée", xp: `${XP_VALUES.sessionDone}` },
  { illu: "match", texte: "Une feuille de match remplie", xp: `${XP_VALUES.match}` },
  { illu: "hygiene", texte: "Une journée notée (sommeil, repas)", xp: `${XP_VALUES.hygiene}` },
  { illu: "bilan", texte: "Le bilan de la semaine envoyé", xp: `${XP_VALUES.bilan}` },
  { illu: "parchemin", texte: "Les trois quêtes du jour", xp: `${XP_QUETES}` },
  { illu: "coffre-ferme", texte: `Le coffre, après ${CIBLE_COFFRE} jours de quêtes`, xp: "50 à 120" },
  { illu: "challenges", texte: "Un challenge du mois réussi", xp: "150 à 200" },
];

/** Comment marche le jeu, et les règles du service. */
export function RulesCard() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[15px] leading-relaxed">
          Ton XP ne baisse jamais. Ton radar, lui, regarde tes dernières semaines : il redescend si tu
          lâches, il remonte si tu reprends. Un jour de repos prévu ne casse pas ta série.
        </p>
        <ul className="mt-3 divide-y divide-hair">
          {GAINS.map((g) => (
            <li key={g.texte} className="flex min-h-[54px] items-center gap-3 py-2">
              <Illu nom={g.illu} taille={36} />
              <span className="min-w-0 flex-1 text-[15px] leading-snug">{g.texte}</span>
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
