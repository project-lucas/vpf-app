import { z } from "zod";

/**
 * Le Google Agenda de l'admin qui fait les visios de départ. Pas de projet
 * Google Cloud ni de jeton à renouveler : un petit script Apps Script
 * (`scripts/google-agenda.gs`), déployé dans SON compte Google, lit ses
 * créneaux pris et pose les rendez-vous. L'app lui parle par son URL, avec un
 * secret partagé.
 *
 *   AGENDA_URL       l'adresse du script déployé (…/exec)
 *   AGENDA_SECRET    le secret ; le script n'en garde que l'empreinte SHA-256
 *   KICKOFF_HOST_ID  le profil de l'admin qui fait les visios : c'est en son
 *                    nom que partent les messages, et lui qu'on prévient
 *
 * Tant qu'il en manque un, toute l'automatisation de la visio reste muette :
 * on ne promet pas un rendez-vous qu'on ne sait pas poser.
 */

export class AgendaError extends Error {}

export interface BusySlot {
  /** millisecondes */
  start: number;
  end: number;
}

export function isAgendaConfigured(): boolean {
  return Boolean(process.env.AGENDA_URL && process.env.AGENDA_SECRET && process.env.KICKOFF_HOST_ID);
}

export function kickoffHostId(): string {
  return process.env.KICKOFF_HOST_ID ?? "";
}

const TIMEOUT_MS = 20_000;

async function call<T extends z.ZodType>(
  action: string,
  payload: Record<string, unknown>,
  schema: T
): Promise<z.infer<T>> {
  const url = process.env.AGENDA_URL;
  const secret = process.env.AGENDA_SECRET;
  if (!url || !secret) throw new AgendaError("agenda non branché");
  let text: string;
  try {
    // Apps Script répond par une redirection vers le contenu : fetch la suit
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, action, ...payload }),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await res.text();
  } catch (err) {
    throw new AgendaError(`agenda injoignable (${err instanceof Error ? err.name : "erreur"})`);
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // une page HTML : script supprimé, accès pas ouvert à « Tout le monde »…
    throw new AgendaError("réponse de l'agenda illisible (déploiement du script à vérifier)");
  }
  const status = z.object({ ok: z.boolean(), error: z.string().optional() }).safeParse(json);
  if (!status.success || !status.data.ok) {
    throw new AgendaError(`agenda : ${(status.success && status.data.error) || "refus"}`);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new AgendaError("réponse de l'agenda inattendue");
  return parsed.data;
}

/** Les créneaux pris entre deux dates, sans le rendez-vous déjà posé pour `key`. */
export async function agendaBusy(from: Date, to: Date, key: string): Promise<BusySlot[]> {
  const out = await call(
    "busy",
    { from: from.getTime(), to: to.getTime(), key },
    z.object({ busy: z.array(z.object({ start: z.number(), end: z.number() })) })
  );
  return out.busy;
}

/**
 * Pose le rendez-vous de `key` (un par joueur : reposer le déplace). Le script
 * revérifie l'agenda sous verrou : `booked: false` = le créneau vient d'être pris.
 */
export async function agendaBook(input: {
  key: string;
  start: Date;
  end: Date;
  title: string;
  description: string;
}): Promise<{ booked: boolean }> {
  return call(
    "book",
    {
      key: input.key,
      start: input.start.getTime(),
      end: input.end.getTime(),
      title: input.title,
      description: input.description,
    },
    z.object({ booked: z.boolean() })
  );
}

/** Retire le rendez-vous de `key` (sans effet s'il n'existe plus). */
export async function agendaCancel(key: string): Promise<void> {
  await call("cancel", { key }, z.object({}));
}
