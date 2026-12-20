"use client";

import { useEffect, useState } from "react";
import { addMatchStat, getMyPlayerLevel, type ExploitsMatch } from "@/app/actions/player";
import { formatDateFr, parisNow } from "@/lib/dates";
import { tapFeedback } from "@/lib/feedback";
import type { MatchRecords, RecordKey } from "@/lib/gamification";
import { EdButton, EdField, EdInput } from "@/components/editorial/forms";
import { Illu } from "@/components/jeu/Illu";
import { LevelPicker } from "./LevelPicker";
import type { Level } from "@/lib/levels";

const TIRS = [
  { key: "twos_inside_made", label: "2 pts intérieur", valeur: 2, illu: "finition" },
  { key: "twos_outside_made", label: "2 pts extérieur", valeur: 2, illu: "defi-tir-saute" },
  { key: "threes_made", label: "3 points", valeur: 3, illu: "defi-trois-points" },
  { key: "free_throws_made", label: "Lancers francs", valeur: 1, illu: "defi-panier" },
] as const;
type TirKey = (typeof TIRS)[number]["key"];

const ZERO: Record<TirKey, number> = {
  twos_inside_made: 0,
  twos_outside_made: 0,
  threes_made: 0,
  free_throws_made: 0,
};

/**
 * La feuille de match : on ajoute ses paniers au doigt, le total se compte tout
 * seul. Saisie définitive, d'où la seconde pression pour confirmer.
 */
export function MatchStatForm({
  records,
  onSuccess,
  initialDate,
  minDate,
}: {
  /** records actuels : sert à détecter un record battu à la saisie */
  records?: MatchRecords;
  onSuccess?: (beaten: RecordKey[], exploits: ExploitsMatch) => void;
  /** date pré-remplie (le week-end qui attend sa feuille) */
  initialDate?: string;
  /** date la plus ancienne acceptée (le samedi du week-end) */
  minDate?: string;
}) {
  const aujourdhui = parisNow().date;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [date, setDate] = useState(initialDate ?? aujourdhui);
  const [isStarter, setIsStarter] = useState(true);
  const [minutes, setMinutes] = useState("");
  const [fouls, setFouls] = useState(0);
  const [tirs, setTirs] = useState(ZERO);
  // niveau de l'équipe affrontée : pré-rempli avec celui du joueur, modifiable
  const [ownLevel, setOwnLevel] = useState<Level | null>(null);
  const [opponentLevel, setOpponentLevel] = useState<Level | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyPlayerLevel()
      .then((level) => {
        if (cancelled || !level) return;
        setOwnLevel(level);
        // ne pas écraser un choix déjà fait pendant le chargement
        setOpponentLevel((current) => current ?? level);
      })
      .catch(() => {
        // sans niveau connu, le joueur choisit lui-même
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // mêmes calculs que le serveur, qui fait foi
  const points = TIRS.reduce((t, s) => t + s.valeur * tirs[s.key], 0);

  /** toute correction annule la demande de confirmation */
  const changer = (f: () => void) => {
    setConfirming(false);
    setError("");
    f();
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!opponentLevel) {
      setError("Choisis le niveau de l'équipe que tu as affrontée.");
      return;
    }
    if (!confirming) {
      setConfirming(true);
      return;
    }

    setLoading(true);
    const result = await addMatchStat({
      match_date: date,
      is_starter: isStarter,
      minutes: Number(minutes) || 0,
      ...tirs,
      fouls,
      opponent_level: opponentLevel,
    });
    setLoading(false);
    setConfirming(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    // records battus par ce match (seulement si un record existait déjà)
    const values: Record<RecordKey, number> = {
      points,
      shots: tirs.threes_made + tirs.twos_inside_made + tirs.twos_outside_made,
      threes: tirs.threes_made,
      twosInside: tirs.twos_inside_made,
      twosOutside: tirs.twos_outside_made,
      freeThrows: tirs.free_throws_made,
    };
    const beaten = records
      ? (Object.keys(values) as RecordKey[]).filter((k) => {
          const r = records[k];
          return r && values[k] > r.value;
        })
      : [];
    setTirs(ZERO);
    setMinutes("");
    setFouls(0);
    onSuccess?.(beaten, result.exploits);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="ed-nuit flex items-center justify-between px-4 py-3">
        <span className="text-[14px] font-semibold text-white/80">Mes points</span>
        <span key={points} className="ed-display animate-pop text-[46px] text-warm" aria-live="polite">
          {points}
        </span>
      </div>

      <ul className="divide-y divide-hair">
        {TIRS.map((t) => (
          <li key={t.key} className="flex items-center gap-3 py-2">
            <Illu nom={t.illu} taille={40} />
            <span className="min-w-0 flex-1">
              <span className="ed-value block text-[18px] leading-[1.05]">{t.label}</span>
              <span className="text-[13px] text-meta">réussis</span>
            </span>
            <Compteur
              label={t.label}
              valeur={tirs[t.key]}
              max={100}
              onChange={(v) => changer(() => setTirs((c) => ({ ...c, [t.key]: v })))}
            />
          </li>
        ))}
        <li className="flex items-center gap-3 py-2">
          <Illu nom="regles" taille={40} />
          <span className="ed-value min-w-0 flex-1 text-[18px]">Fautes</span>
          <Compteur label="Fautes" valeur={fouls} max={20} onChange={(v) => changer(() => setFouls(v))} />
        </li>
      </ul>

      <div className="grid grid-cols-2 gap-3">
        <EdField label="Temps de jeu (min)">
          <EdInput
            type="number"
            min={0}
            max={60}
            required
            inputMode="numeric"
            value={minutes}
            onChange={(e) => changer(() => setMinutes(e.target.value))}
            placeholder="24"
          />
        </EdField>
        <EdField label="Date du match">
          {/* max = aujourd'hui : un match ne se joue pas dans le futur (validé aussi côté serveur) */}
          <EdInput
            type="date"
            required
            min={minDate}
            max={aujourdhui}
            value={date}
            onChange={(e) => changer(() => setDate(e.target.value))}
          />
        </EdField>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">J&apos;ai démarré le match</p>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: "Titulaire", value: true },
            { label: "Sur le banc", value: false },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => changer(() => setIsStarter(opt.value))}
              aria-pressed={isStarter === opt.value}
              className={`ed-value h-12 rounded-[14px] border-2 text-[18px] ${
                isStarter === opt.value ? "border-ink bg-ink text-white" : "border-bord bg-card text-meta"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Niveau de l&apos;équipe adverse</p>
        <LevelPicker
          value={opponentLevel}
          ownLevel={ownLevel}
          onChange={(level) => changer(() => setOpponentLevel(level))}
        />
        {!ownLevel && (
          <p className="mt-2 text-[13px] text-meta">
            Indique ton niveau dans Réglages : il sera proposé d&apos;office.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[14px] font-semibold text-danger">
          {error}
        </p>
      )}
      {confirming ? (
        // la question prend la place du bouton : elle se montre entière, même
        // au bas d'une fenêtre qui défile
        <div
          ref={montrer}
          role="group"
          aria-label="Confirmation"
          className="scroll-mb-5 rounded-2xl bg-or-pale p-4"
        >
          <p className="ed-value text-[22px] text-ink">
            {points} point{points > 1 ? "s" : ""}, c&apos;est bien ça ?
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-or-encre">
            Match du {formatDateFr(date)}. Une fois enregistrée, ta feuille ne se modifie plus.
          </p>
          <div className="mt-3 flex gap-2">
            <EdButton variant="ghost" className="min-w-0 flex-1 !px-2 !text-[19px]" disabled={loading} onClick={() => setConfirming(false)}>
              Corriger
            </EdButton>
            <EdButton type="submit" variant="red" className="min-w-0 flex-[1.3] !px-2 !text-[19px]" disabled={loading}>
              {loading ? "Un instant…" : "C'est ça"}
            </EdButton>
          </div>
        </div>
      ) : (
        <EdButton type="submit" variant="red" full>
          Enregistrer le match
        </EdButton>
      )}
    </form>
  );
}

/** Amène la confirmation à l'écran quand elle apparaît (référence stable : une
 *  seule fois, pas à chaque rendu). */
function montrer(el: HTMLDivElement | null) {
  if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "end", behavior: "smooth" }));
}

function Compteur({
  label,
  valeur,
  max,
  onChange,
}: {
  label: string;
  valeur: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const touche =
    "flex h-12 w-12 items-center justify-center rounded-[14px] border-2 border-b-4 text-[26px] font-bold leading-none active:translate-y-0.5 disabled:opacity-35";
  return (
    <div className="flex shrink-0 items-center" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`${label} : un de moins`}
        disabled={valeur === 0}
        onClick={() => {
          tapFeedback();
          onChange(valeur - 1);
        }}
        className={`${touche} border-bord bg-card text-ink`}
      >
        −
      </button>
      <output className="ed-value w-11 text-center text-[28px]">{valeur}</output>
      <button
        type="button"
        aria-label={`${label} : un de plus`}
        disabled={valeur >= max}
        onClick={() => {
          tapFeedback();
          onChange(valeur + 1);
        }}
        className={`${touche} border-[#050919] bg-ink text-white`}
      >
        +
      </button>
    </div>
  );
}
