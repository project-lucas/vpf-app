"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { enregistrerChallenge, retirerEssaiJoueur, type SaisieChallenge } from "@/app/actions/jeu";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { FormError } from "@/components/ui/FormError";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { Illu } from "@/components/jeu/Illu";
import { formatDateFr } from "@/lib/dates";
import {
  CATALOGUE,
  ILLUS_CHALLENGE,
  KIND_LABELS,
  type MatchMetric,
} from "@/lib/jeu/catalogue-challenges";
import { chiffre, type Challenge } from "@/lib/jeu/challenges";

export interface Marque {
  playerId: string;
  nom: string;
  valeur: number;
  le: string;
  reussi: boolean;
}

type ChallengeStaff = Challenge & { marques: Marque[] };

interface RecordStaff {
  slug: string;
  label: string;
  unit: string;
  illu: string;
  valeur: number;
  qui: string;
  le: string;
}

const METRIQUES: { value: MatchMetric; label: string }[] = [
  { value: "points", label: "Points" },
  { value: "threes", label: "Paniers à 3 points" },
  { value: "twos", label: "Paniers à 2 points" },
  { value: "free_throws", label: "Lancers francs" },
];

const nomMois = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Les quatre challenges du mois, ceux du suivant, et les records du centre. */
export function ChallengesStaff({
  mois,
  prochain,
  challenges,
  records,
}: {
  mois: string;
  prochain: string;
  challenges: ChallengeStaff[];
  records: RecordStaff[];
}) {
  const [edite, setEdite] = useState<ChallengeStaff | null>(null);
  const du = (m: string) => challenges.filter((c) => c.month === m);

  const liste = (m: string, vide: string) =>
    du(m).length === 0 ? (
      <p className="text-sm text-navy-500">{vide}</p>
    ) : (
      <ul className="space-y-2.5">
        {du(m).map((c) => (
          <LigneChallenge key={c.id} c={c} onModifier={() => setEdite(c)} ouvrable={m === mois} />
        ))}
      </ul>
    );

  const absents = "Les challenges arrivent avec la prochaine mise à jour de la base.";

  return (
    <>
      <Tabs
        items={[
          { key: "mois", label: majuscule(nomMois(mois)), content: liste(mois, absents) },
          {
            key: "prochain",
            label: majuscule(nomMois(prochain)),
            content: (
              <>
                <p className="mb-3 text-sm text-navy-500">
                  Les joueurs les découvrent le 1er {nomMois(prochain)}. D&apos;ici là, change ce que tu veux.
                </p>
                {liste(prochain, absents)}
              </>
            ),
          },
          {
            key: "records",
            label: "Records de VPF",
            content: records.length ? (
              <ul className="divide-y divide-navy-100">
                {records.map((r) => (
                  <li key={r.slug} className="flex items-center gap-3 py-2.5">
                    <Illu nom={r.illu} taille={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-navy-900">{r.label}</span>
                      <span className="block text-[13px] text-navy-500">
                        {r.qui}, {formatDateFr(r.le)}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="font-display block text-[24px] font-extrabold leading-none text-navy-900">
                        {chiffre(r.valeur)}
                      </span>
                      <span className="text-[12px] text-navy-400">{r.unit}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-navy-500">Pas encore de record : ils naissent des feuilles de match et des challenges.</p>
            ),
          },
        ]}
      />
      {edite && <Reglage key={edite.id} c={edite} onClose={() => setEdite(null)} />}
    </>
  );
}

function LigneChallenge({
  c,
  onModifier,
  ouvrable,
}: {
  c: ChallengeStaff;
  onModifier: () => void;
  /** le mois en cours a des scores à montrer */
  ouvrable: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const reussis = c.marques.filter((m) => m.reussi).length;
  return (
    <li className="shadow-soft rounded-[18px] bg-white px-3.5 py-3">
      <div className="flex items-center gap-3">
        <Illu nom={c.illustration} taille={52} />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-navy-400">{KIND_LABELS[c.kind]}</p>
          <p className="text-[15px] font-bold leading-snug text-navy-900">{c.title}</p>
          <p className="mt-0.5 text-[13px] text-navy-500">
            Cible {c.higher_is_better ? "" : "sous "}
            {chiffre(c.target)} {c.unit} · {c.xp} XP
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onModifier}>
          Modifier
        </Button>
      </div>

      {ouvrable &&
        (c.marques.length === 0 ? (
          <p className="mt-2.5 border-t border-navy-100 pt-2.5 text-[13px] text-navy-400">
            {c.metric ? "Aucune feuille de match ce mois-ci." : "Personne ne l'a encore tenté."}
          </p>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={ouvert}
              onClick={() => setOuvert(!ouvert)}
              className="mt-2.5 flex min-h-10 w-full items-center justify-between border-t border-navy-100 pt-2 text-left text-[13px] font-semibold text-navy-700"
            >
              <span>
                {reussis} réussi{reussis > 1 ? "s" : ""} sur {c.marques.length}{" "}
                {c.metric ? "joueur" : "participant"}
                {c.marques.length > 1 ? "s" : ""}
              </span>
              <ChevronDown size={16} className={`text-navy-400 transition-transform ${ouvert ? "rotate-180" : ""}`} />
            </button>
            {ouvert && (
              <ul className="divide-y divide-navy-50">
                {c.marques.map((m) => (
                  <LigneMarque key={m.playerId} c={c} m={m} />
                ))}
              </ul>
            )}
          </>
        ))}
    </li>
  );
}

function LigneMarque({ c, m }: { c: ChallengeStaff; m: Marque }) {
  const [demande, setDemande] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  return (
    <li className="flex min-h-11 items-center gap-2 py-1.5">
      <span className="min-w-0 flex-1 truncate text-sm text-navy-800">{m.nom}</span>
      {demande ? (
        <>
          {erreur && <span className="text-[13px] text-danger">{erreur}</span>}
          <Button variant="ghost" size="sm" onClick={() => setDemande(false)}>
            Garder
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={enCours}
            onClick={() =>
              demarrer(async () => {
                const r = await retirerEssaiJoueur(c.id, m.playerId);
                if (!r.ok) setErreur(r.error);
              })
            }
          >
            Retirer ses scores
          </Button>
        </>
      ) : (
        <>
          {m.reussi && <Badge tone="success">réussi</Badge>}
          <span className="font-display w-14 text-right text-[18px] font-extrabold tabular-nums text-navy-900">
            {chiffre(m.valeur)}
          </span>
          {/* un score de match vient de sa feuille : il ne se retire pas ici */}
          {!c.metric && (
            <button
              type="button"
              onClick={() => setDemande(true)}
              aria-label={`Retirer les scores de ${m.nom}`}
              className="flex h-10 w-9 items-center justify-center rounded-lg text-navy-300 hover:bg-navy-50 hover:text-danger"
            >
              <Trash2 size={15} />
            </button>
          )}
        </>
      )}
    </li>
  );
}

const AUTRE = "autre";

/** Régler un challenge : choisir une épreuve du catalogue, ou en inventer une. */
function Reglage({ c, onClose }: { c: ChallengeStaff; onClose: () => void }) {
  const catalogue = CATALOGUE[c.kind];
  const match = c.kind === "match";
  // une épreuve déjà tentée ne change plus : les scores n'auraient plus de sens
  const verrou = !match && c.marques.length > 0;
  const [epreuve, setEpreuve] = useState(catalogue.some((e) => e.slug === c.slug) ? c.slug : AUTRE);
  const [s, setS] = useState<SaisieChallenge>({
    title: c.title,
    description: c.description,
    unit: c.unit,
    target: c.target,
    max_value: c.max_value,
    higher_is_better: c.higher_is_better,
    xp: c.xp,
    illustration: c.illustration,
    video_url: c.video_url,
    metric: c.metric,
    slug: c.slug,
  });
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();
  const change = (p: Partial<SaisieChallenge>) => {
    setErreur("");
    setS((x) => ({ ...x, ...p }));
  };

  function choisirEpreuve(slug: string) {
    setEpreuve(slug);
    const m = catalogue.find((e) => e.slug === slug);
    if (!m) return change({ slug: "", title: "", description: "", unit: "", video_url: "" });
    change({
      slug: m.slug,
      title: m.title,
      description: m.description,
      unit: m.unit,
      target: m.target,
      max_value: m.max_value,
      higher_is_better: m.higher_is_better ?? true,
      xp: m.xp,
      illustration: m.illustration,
      metric: m.metric ?? null,
      video_url: "",
    });
  }

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    demarrer(async () => {
      const r = await enregistrerChallenge(c.id, { ...s, slug: epreuve === AUTRE && !verrou ? "" : s.slug });
      if (r.ok) onClose();
      else setErreur(r.error);
    });
  }

  const nombre = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <Modal open onClose={onClose} title={`${KIND_LABELS[c.kind]}, ${nomMois(c.month)}`}>
      <form onSubmit={enregistrer} className="space-y-4">
        {verrou ? (
          <p className="text-sm text-navy-500">
            {c.marques.length} joueur{c.marques.length > 1 ? "s l'ont" : " l'a"} déjà tenté : l&apos;épreuve reste,
            tu peux changer la cible, le texte et l&apos;XP.
          </p>
        ) : (
          <Field label="Épreuve">
            <Select value={epreuve} onChange={(e) => choisirEpreuve(e.target.value)}>
              {catalogue.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.title}
                </option>
              ))}
              {!match && <option value={AUTRE}>Une autre, à inventer</option>}
            </Select>
          </Field>
        )}
        <Field label="Nom">
          <Input required maxLength={80} value={s.title} onChange={(e) => change({ title: e.target.value })} />
        </Field>
        <Field label="Consigne">
          <Textarea
            maxLength={600}
            value={s.description}
            onChange={(e) => change({ description: e.target.value })}
            placeholder="Comment la faire, ce qui compte, ce qui ne compte pas."
          />
        </Field>

        {match && (
          <Field label="Statistique suivie sur la feuille de match">
            <Select value={s.metric ?? "points"} onChange={(e) => change({ metric: e.target.value as MatchMetric })}>
              {METRIQUES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          <Field label="Cible">
            <Input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={0.1}
              required
              value={s.target || ""}
              onChange={(e) => change({ target: nombre(e.target.value) })}
            />
          </Field>
          <Field label="Unité">
            <Input maxLength={24} value={s.unit} placeholder="pompes" onChange={(e) => change({ unit: e.target.value })} />
          </Field>
          <Field label="XP">
            <Input
              type="number"
              inputMode="numeric"
              min={10}
              max={500}
              step={10}
              required
              value={s.xp || ""}
              onChange={(e) => change({ xp: nombre(e.target.value) })}
            />
          </Field>
        </div>

        {!match && (
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="On cherche à faire">
              <Select
                value={s.higher_is_better ? "plus" : "moins"}
                disabled={verrou}
                onChange={(e) => change({ higher_is_better: e.target.value === "plus" })}
              >
                <option value="plus">Le plus</option>
                <option value="moins">Le moins</option>
              </Select>
            </Field>
            <Field label="Score maximum">
              <Input
                type="number"
                inputMode="decimal"
                step="0.1"
                required
                value={s.max_value || ""}
                onChange={(e) => change({ max_value: nombre(e.target.value) })}
              />
            </Field>
          </div>
        )}

        <div role="group" aria-label="Illustration">
          <p className="mb-1.5 text-sm font-semibold text-navy-700">Illustration</p>
          <div className="grid grid-cols-6 gap-1">
            {ILLUS_CHALLENGE.map((i) => (
              <button
                key={i}
                type="button"
                aria-label={i}
                aria-pressed={s.illustration === i}
                onClick={() => change({ illustration: i })}
                className={`flex h-12 items-center justify-center rounded-xl border-2 ${
                  s.illustration === i ? "border-navy-800 bg-navy-50" : "border-transparent"
                }`}
              >
                <Illu nom={i} taille={36} />
              </button>
            ))}
          </div>
        </div>

        <Field label="Vidéo de démonstration (facultatif)">
          <Input
            type="url"
            value={s.video_url}
            placeholder="https://"
            onChange={(e) => change({ video_url: e.target.value })}
          />
        </Field>

        {erreur && <FormError>{erreur}</FormError>}
        <Button type="submit" size="lg" full loading={enCours}>
          Enregistrer
        </Button>
      </form>
    </Modal>
  );
}
