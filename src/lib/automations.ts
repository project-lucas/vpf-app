import { createAdminClient } from "./supabase/admin";
import { sendPushToUser, type PushPayload } from "./push";

/**
 * Les messages automatiques (0043, signés depuis 0051) : un message dans le
 * fil Global du joueur, doublé d'un push s'il a activé les notifications. Le
 * message dans le fil est ce qui garantit que le rappel existe même sans
 * push — un push n'arrive qu'à ceux qui ont installé l'app et dit oui.
 *
 * Il part AU NOM DU COACH RÉFÉRENT du joueur (`players.coach_id`) : le joueur
 * lit « Lucas », pas « VPF », et le référent retrouve le message parmi les
 * siens (vert, à droite, modifiable). `is_system` reste posé : c'est ce qui
 * l'écarte des boîtes du staff et des alertes « silence ». Sans référent, le
 * message part sans auteur et s'affiche « VPF ».
 *
 * Idempotent par (joueur, nature, référence) grâce à `notification_log` : le
 * cron tourne toutes les 10 minutes, un rappel ne doit partir qu'une fois.
 * Réservé au serveur (service_role) : un client ne peut pas écrire `is_system`.
 */
export async function postSystemMessage(input: {
  playerId: string;
  /** nature du rappel (clé du journal des envois) */
  kind: string;
  /** référence de l'occurrence : la semaine, le match… */
  refKey: string;
  /** le texte, tel que le joueur le lira dans son fil */
  body: string;
  /** push à envoyer en plus, si le joueur a activé les notifications */
  push: PushPayload | null;
  /** signer d'un autre membre du staff que le référent (la visio de départ) */
  senderId?: string;
}): Promise<boolean> {
  const admin = createAdminClient();
  const { data: logged } = await admin
    .from("notification_log")
    .upsert(
      { user_id: input.playerId, kind: input.kind, ref_key: input.refKey },
      { onConflict: "user_id,kind,ref_key", ignoreDuplicates: true }
    )
    .select("id");
  if (!logged || logged.length === 0) return false;

  const { data: player } = input.senderId
    ? { data: { coach_id: input.senderId } }
    : await admin.from("players").select("coach_id").eq("id", input.playerId).maybeSingle();
  const { error } = await admin.from("conversation_messages").insert({
    player_id: input.playerId,
    channel: "global",
    sender_id: (player?.coach_id as string | null) ?? null,
    is_system: true,
    body: input.body.slice(0, 2000),
  });
  if (error) {
    // on rend la clé : le prochain passage du cron réessaiera, rien ne part
    console.error("[automations] message système refusé", {
      playerId: input.playerId,
      kind: input.kind,
      message: error.message,
    });
    await admin
      .from("notification_log")
      .delete()
      .match({ user_id: input.playerId, kind: input.kind, ref_key: input.refKey });
    return false;
  }
  if (input.push) await sendPushToUser(input.playerId, input.push);
  return true;
}

/**
 * Les références déjà envoyées pour ces joueurs : à lire en une requête avant
 * une boucle, pour n'appeler `postSystemMessage` que pour les absents (le
 * cron passe toutes les 10 minutes).
 */
export async function alreadySent(
  kind: string,
  pairs: { playerId: string; refKey: string }[]
): Promise<Set<string>> {
  if (pairs.length === 0) return new Set();
  const admin = createAdminClient();
  const { data } = await admin
    .from("notification_log")
    .select("user_id, ref_key")
    .eq("kind", kind)
    .in("user_id", [...new Set(pairs.map((p) => p.playerId))])
    .in("ref_key", [...new Set(pairs.map((p) => p.refKey))]);
  return new Set((data ?? []).map((r) => `${r.user_id}|${r.ref_key}`));
}

/**
 * Rappel par push SEUL, sans message dans le fil (depuis le 05/11/2026 pour le
 * bilan du dimanche et la feuille de match du week-end : le joueur a déjà la
 * porte bloquante dans l'app, un message en plus encombrait ses discussions).
 * Même idempotence que `postSystemMessage` : la clé est posée dans
 * `notification_log` avant l'envoi, un push ne part qu'une fois par occurrence.
 */
export async function sendReminderPush(input: {
  playerId: string;
  kind: string;
  refKey: string;
  push: PushPayload;
}): Promise<boolean> {
  const admin = createAdminClient();
  const { data: logged } = await admin
    .from("notification_log")
    .upsert(
      { user_id: input.playerId, kind: input.kind, ref_key: input.refKey },
      { onConflict: "user_id,kind,ref_key", ignoreDuplicates: true }
    )
    .select("id");
  if (!logged || logged.length === 0) return false;
  await sendPushToUser(input.playerId, input.push);
  return true;
}

/**
 * Douleur forte au check-in ou blessure au bilan : le joueur reçoit tout de
 * suite un message de son référent dans son fil Global (une fois par jour),
 * pour qu'il sache qu'on a vu et qu'on adapte — sans attendre que le staff
 * ouvre l'app. Le coach, lui, est prévenu par push (`alertCoachOfPain`), et
 * Jarvis propose dans sa file le remplacement des séances qui chargent la zone.
 */
export async function acknowledgePain(input: {
  playerId: string;
  firstName: string;
  /** « 7/10 au check-in » ou « blessure au bilan » */
  detail: string;
  date: string;
}): Promise<boolean> {
  const prenom = input.firstName.trim() || "toi";
  return postSystemMessage({
    playerId: input.playerId,
    kind: "pain_ack",
    refKey: `pain:${input.date}`,
    body: `${prenom}, j'ai bien vu que tu as mal (${input.detail}). On adapte ton programme : ne force pas sur la zone en attendant. Dis-moi ici où ça fait mal et depuis quand 🙏`,
    push: null,
  });
}
