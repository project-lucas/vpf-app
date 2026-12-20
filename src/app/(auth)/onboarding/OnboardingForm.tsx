"use client";

import { useState } from "react";
import { completeOnboarding } from "@/app/actions/auth";
import { EdButton, EdField, EdInput, EdTextarea } from "@/components/editorial/forms";
import { Tricolore } from "@/components/editorial/primitives";
import { Illu } from "@/components/jeu/Illu";
import { FormError } from "@/components/ui/FormError";
import { POSITIONS } from "@/lib/constants";
import { successFeedback, tapFeedback } from "@/lib/feedback";

const ETAPES = [
  { titre: "Qui es-tu ?", phrase: "Ta carte de joueur se remplit en même temps." },
  { titre: "Ton jeu", phrase: "Ton poste et ton club, pour que ton programme te ressemble." },
  { titre: "Ton objectif", phrase: "Ton coach référent le lit et construit ta saison avec." },
];

/**
 * L'arrivée d'un nouveau joueur : trois petites étapes, et sa carte qui se
 * remplit au fil des réponses. Ces informations sont lues par son coach
 * référent, qui est ensuite le seul à pouvoir les modifier.
 */
export function OnboardingForm() {
  const [etape, setEtape] = useState(0);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [naissance, setNaissance] = useState("");
  const [poste, setPoste] = useState("");
  const [club, setClub] = useState("");
  const [taille, setTaille] = useState("");
  const [poids, setPoids] = useState("");
  const [objectif, setObjectif] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const derniere = etape === ETAPES.length - 1;

  async function suite(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (etape === 1 && !poste) return setError("Choisis ton poste.");
    if (!derniere) {
      tapFeedback();
      setEtape(etape + 1);
      window.scrollTo({ top: 0 });
      return;
    }
    setLoading(true);
    const result = await completeOnboarding({
      first_name: prenom,
      last_name: nom,
      position: poste,
      club,
      birthdate: naissance,
      height_cm: Number(taille),
      weight_kg: Number(poids),
      season_goal: objectif,
    });
    if (!result.ok) {
      setLoading(false);
      setError(result.error);
      return;
    }
    successFeedback();
    window.location.href = "/planning";
  }

  return (
    <form onSubmit={suite}>
      {/* la carte qui se remplit */}
      <div className="ed-nuit relative overflow-hidden border-2 border-b-[6px] border-[#050919] p-5">
        <div className="flex items-center gap-4">
          <span className="ed-display flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-full border-4 border-warm bg-ink2 text-[36px] text-white">
            {prenom || nom ? `${prenom[0] ?? ""}${nom[0] ?? ""}` : "?"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="ed-display line-clamp-2 break-words text-[28px] text-white">
              {prenom || nom ? `${prenom} ${nom}` : "Ta carte"}
            </p>
            <p className="mt-1.5 truncate text-[14px] text-white/75">
              {[poste, club].filter(Boolean).join(" · ") || "Rookie · niveau 1"}
            </p>
          </div>
          <Illu nom="niveau-rookie" taille={62} priority />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Tricolore />
        <div
          role="progressbar"
          aria-label="Étapes"
          aria-valuemin={1}
          aria-valuemax={ETAPES.length}
          aria-valuenow={etape + 1}
          className="flex gap-1.5"
        >
          {ETAPES.map((e, i) => (
            <i
              key={e.titre}
              aria-hidden
              className={`block h-2 w-8 -skew-x-[18deg] rounded-[3px] ${i <= etape ? "bg-orange" : "bg-tan"}`}
            />
          ))}
        </div>
      </div>
      <h1 className="ed-display mt-2.5 text-[38px]">{ETAPES[etape].titre}</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-meta">{ETAPES[etape].phrase}</p>

      <div key={etape} className="mt-5 space-y-4">
        {etape === 0 && (
          <>
            <EdField label="Prénom">
              <EdInput required autoComplete="given-name" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
            </EdField>
            <EdField label="Nom">
              <EdInput required autoComplete="family-name" value={nom} onChange={(e) => setNom(e.target.value)} />
            </EdField>
            <EdField label="Date de naissance">
              <EdInput type="date" required value={naissance} onChange={(e) => setNaissance(e.target.value)} />
            </EdField>
          </>
        )}

        {etape === 1 && (
          <>
            <div role="group" aria-label="Ton poste">
              <p className="mb-1.5 text-[13px] font-semibold text-ink">Ton poste</p>
              <div className="flex flex-wrap gap-2">
                {POSITIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={poste === p}
                    onClick={() => {
                      tapFeedback();
                      setPoste(p);
                    }}
                    className={`ed-value h-12 rounded-[14px] border-2 px-4 text-[18px] transition-transform active:scale-95 ${
                      poste === p ? "border-ink bg-ink text-white" : "border-bord bg-card text-ink"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <EdField label="Ton club">
              <EdInput
                required
                placeholder="Nom de ton club"
                value={club}
                onChange={(e) => setClub(e.target.value)}
              />
            </EdField>
            <div className="grid grid-cols-2 gap-3">
              <EdField label="Taille (cm)">
                <EdInput
                  type="number"
                  required
                  min={100}
                  max={260}
                  inputMode="numeric"
                  value={taille}
                  onChange={(e) => setTaille(e.target.value)}
                />
              </EdField>
              <EdField label="Poids (kg)">
                <EdInput
                  type="number"
                  required
                  min={20}
                  max={250}
                  step="0.1"
                  inputMode="decimal"
                  value={poids}
                  onChange={(e) => setPoids(e.target.value)}
                />
              </EdField>
            </div>
          </>
        )}

        {etape === 2 && (
          <div className="flex flex-col items-center gap-4">
            <Illu nom="objectif" taille={120} />
            <EdTextarea
              aria-label="Ton objectif de saison"
              required
              className="!min-h-28"
              placeholder="Devenir titulaire en équipe 1 et progresser au tir extérieur"
              value={objectif}
              onChange={(e) => setObjectif(e.target.value)}
            />
          </div>
        )}

        {error && <FormError>{error}</FormError>}
      </div>

      <EdButton type="submit" variant="red" full disabled={loading} className="mt-6">
        {loading ? "Un instant…" : derniere ? "Entrer sur le terrain" : "Continuer"}
      </EdButton>
      {etape > 0 && (
        <button
          type="button"
          onClick={() => {
            setError("");
            setEtape(etape - 1);
          }}
          className="mt-1 min-h-11 w-full text-[15px] font-semibold text-meta"
        >
          Retour
        </button>
      )}
    </form>
  );
}
