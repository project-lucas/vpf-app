"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pencil, SmilePlus, Trash2, X } from "lucide-react";
import { MESSAGE_MAX_LENGTH } from "@/lib/constants";
import { REACTIONS, type ConversationMessageWithSender, type ReactionEmoji, type UserRole } from "@/lib/types";
import { MessageAttachment } from "./MessageAttachment";

/** Étiquette de rôle à côté du nom de l'expéditeur (rien pour le joueur). */
function roleLabel(role: UserRole | null): string {
  if (role === "coach") return "Coach";
  if (role === "admin") return "Staff VPF";
  if (role === "parent") return "Parent";
  return "";
}

/**
 * Couleur du prénom dans un fil à plusieurs, comme les groupes WhatsApp :
 * stable pour une même personne, lisible sur la bulle blanche.
 */
const NAME_COLORS = ["#d14d72", "#1f8a70", "#7b5ea7", "#c2601a", "#2a6fb0", "#a2384f", "#3b7a2a", "#b5651d"];
function nameColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

/** « 14:32 », en heure de Paris. */
function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
}

/**
 * Un message du fil, façon WhatsApp : la bulle (verte à droite pour soi,
 * blanche à gauche pour les autres, prénom en couleur), sa pièce jointe, et
 * l'heure dans le coin de la bulle.
 *
 * Ses propres messages se modifient ou se suppriment depuis le petit menu de
 * la bulle (toujours visible : au doigt il n'y a pas de survol). La
 * modification (0036) laisse la mention « modifié » ; la pièce jointe ne se
 * remplace jamais — on supprime. Un admin a le même menu sur les messages du
 * staff et les rappels automatiques (`canManage`, 0051) — la RLS tranche.
 */
export function MessageBubble({
  message,
  own,
  canManage = own,
  showName = true,
  variant = "coach",
  disabled,
  onEdit,
  onDelete,
  onReact,
}: {
  message: ConversationMessageWithSender;
  own: boolean;
  /** le menu Modifier / Supprimer (par défaut : ses propres messages) */
  canManage?: boolean;
  /** prénom au-dessus du texte (masqué quand la même personne enchaîne) */
  showName?: boolean;
  /** "editorial" : couleurs du joueur (navy pour soi, blanc pour les autres) */
  variant?: "editorial" | "coach";
  disabled: boolean;
  onEdit: (id: string, body: string) => Promise<{ ok: boolean; error?: string }>;
  onDelete: (id: string) => void;
  /** poser, changer ou retirer (`null`) sa réaction ; absent = pas de réactions */
  onReact?: (id: string, emoji: ReactionEmoji | null) => void;
}) {
  const [choix, setChoix] = useState(false);
  const reactions = message.reactions ?? [];
  const mienne = reactions.find((r) => r.mine)?.emoji ?? null;
  const reagir = (emoji: ReactionEmoji) => {
    setChoix(false);
    onReact?.(message.id, emoji === mienne ? null : emoji);
  };
  const [isEditing, setIsEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [draft, setDraft] = useState(message.body);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const label = roleLabel(message.sender_role);

  // la zone d'édition suit la hauteur du texte…
  useLayoutEffect(() => {
    const el = editRef.current;
    if (!isEditing || !el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [isEditing, draft]);

  // …et ne prend le curseur qu'à l'ouverture
  useLayoutEffect(() => {
    const el = editRef.current;
    if (!isEditing || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [isEditing]);

  function startEdit() {
    setDraft(message.body);
    setError(null);
    setMenuOpen(false);
    setIsConfirming(false);
    setIsEditing(true);
  }

  async function save() {
    const body = draft.trim();
    if (body === message.body.trim()) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    const result = await onEdit(message.id, body);
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Modification impossible.");
      return;
    }
    setIsEditing(false);
  }

  const ed = variant === "editorial";
  // sur la bulle navy du joueur, tout ce qui est secondaire passe en clair
  const sombre = ed && own;
  // une photo ou une vidéo occupe le coin de la bulle : la flèche se pose dessus
  const surImage = message.attachment_kind === "image" || message.attachment_kind === "video";
  const meta = (
    <span
      className={`ml-2 inline-flex translate-y-1 items-center gap-1 whitespace-nowrap align-bottom leading-none ${
        ed ? "text-[12px]" : "text-[11px]"
      } ${sombre ? "text-white/70" : ed ? "text-meta" : "text-[#667781]"}`}
    >
      {message.edited_at && <span>modifié</span>}
      <span className="tabular-nums">{timeOf(message.created_at)}</span>
      {own && <Check size={13} strokeWidth={2.5} className={sombre ? "text-warm" : "text-[#53bdeb]"} aria-label="Envoyé" />}
    </span>
  );

  const bouton = onReact && !isEditing && (
    <button
      type="button"
      onClick={() => setChoix((v) => !v)}
      aria-label="Réagir au message"
      aria-expanded={choix}
      className={`flex h-11 w-9 shrink-0 items-center justify-center self-center opacity-45 transition-opacity hover:opacity-100 ${
        ed ? "text-meta" : "text-[#667781]"
      } ${choix ? "!opacity-100" : ""}`}
    >
      <SmilePlus size={19} />
    </button>
  );

  return (
    <div
      className={`flex ${ed ? "px-4" : "px-[6%]"} ${own ? "justify-end" : "justify-start"} ${
        reactions.length > 0 ? "mb-4" : ""
      }`}
    >
      {own && bouton}
      <div
        className={
          ed
            ? `group relative min-w-[96px] max-w-[84%] rounded-2xl px-3.5 pb-2 pt-2 text-[16px] leading-[1.4] sm:max-w-[65%] ${
                own ? "rounded-br-[5px] bg-ink text-white" : "rounded-bl-[5px] bg-card text-ink"
              }`
            : `group relative min-w-[84px] max-w-[85%] rounded-lg px-2.5 pb-1.5 pt-1.5 text-[14.5px] leading-[1.4] text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] sm:max-w-[65%] ${
                own ? "rounded-tr-none bg-[#d9fdd3]" : "rounded-tl-none bg-white"
              }`
        }
      >
        {/* le petit menu : ses propres messages, ou ceux qu'on peut modérer */}
        {canManage && !isEditing && (
          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setIsConfirming(false);
            }}
            aria-label="Options du message"
            aria-expanded={menuOpen}
            className={
              ed
                ? `absolute -right-0.5 -top-0.5 z-[1] flex h-11 w-11 items-center justify-center ${
                    own || surImage ? "text-white" : "text-meta"
                  }`
                : `absolute right-1 top-1 z-[1] rounded-full p-0.5 text-[#667781] opacity-60 transition-opacity hover:opacity-100 group-hover:opacity-100 ${
                    own ? "bg-[#d9fdd3]/90" : "bg-white/90"
                  }`
            }
          >
            {ed ? (
              <span className={`flex h-7 w-7 items-center justify-center rounded-full ${surImage ? "bg-ink/75" : ""}`}>
                <ChevronDown size={16} />
              </span>
            ) : (
              <ChevronDown size={15} />
            )}
          </button>
        )}
        {menuOpen && (
          <div className="absolute right-1 top-6 z-10 w-40 overflow-hidden rounded-xl bg-white py-1 text-[15px] text-[#111b21] shadow-[0_2px_14px_rgba(11,20,26,0.25)]">
            {isConfirming ? (
              <>
                <p className={`px-3 py-1.5 text-[#667781] ${ed ? "text-[13px]" : "text-[12px]"}`}>Supprimer pour tout le monde ?</p>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(message.id);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left font-semibold text-[#ea0038] hover:bg-[#f5f6f6] disabled:opacity-40"
                >
                  <Trash2 size={15} /> Supprimer
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirming(false)}
                  className="w-full px-3 py-2 text-left hover:bg-[#f5f6f6]"
                >
                  Annuler
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startEdit}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#f5f6f6]"
                >
                  <Pencil size={15} /> {message.body ? "Modifier" : "Ajouter un texte"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirming(true)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#f5f6f6]"
                >
                  <Trash2 size={15} /> Supprimer
                </button>
              </>
            )}
          </div>
        )}

        {!own && showName && (
          <p className={`mb-0.5 pr-4 font-semibold ${ed ? "text-[14px]" : "text-[12.5px]"}`} style={{ color: nameColor(message.sender_name) }}>
            {message.sender_name}
            {label && <span className="font-normal text-[#667781]"> · {label}</span>}
          </p>
        )}

        {message.attachment_kind && (
          <div className={`${message.body ? "mb-1" : ""} ${ed && canManage && !surImage ? "pr-7" : ""}`}>
            <MessageAttachment
              url={message.attachment_url}
              kind={message.attachment_kind}
              name={message.attachment_name ?? "pièce jointe"}
              size={message.attachment_size}
              duration={message.attachment_duration}
              own={sombre}
              variant={variant}
            />
          </div>
        )}

        {isEditing ? (
          <div className="w-[min(70vw,320px)] max-w-full">
            <textarea
              ref={editRef}
              value={draft}
              rows={1}
              onChange={(e) => setDraft(e.target.value.slice(0, MESSAGE_MAX_LENGTH))}
              onKeyDown={(e) => {
                if (e.key === "Escape") setIsEditing(false);
              }}
              className="w-full resize-none rounded-md bg-white px-2 py-1.5 text-[16px] text-[#111b21] focus:outline-none"
            />
            <div className="mt-1 flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                aria-label="Annuler la modification"
                className={`rounded-full p-1.5 hover:bg-black/5 ${sombre ? "text-white/80" : "text-[#667781]"}`}
              >
                <X size={16} />
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={isSaving}
                aria-label="Enregistrer la modification"
                className={`rounded-full p-1.5 text-white disabled:opacity-40 ${ed ? "bg-orange" : "bg-[#00a884]"}`}
              >
                <Check size={16} />
              </button>
            </div>
          </div>
        ) : message.body ? (
          <p className={`whitespace-pre-wrap break-words ${ed && canManage ? "pr-5" : ""}`}>
            {message.body}
            {meta}
          </p>
        ) : (
          <p className="text-right">{meta}</p>
        )}

        {error && <p className="mt-1 text-[11px] font-semibold text-[#ea0038]">{error}</p>}

        {choix && (
          <div
            role="group"
            aria-label="Choisir une réaction"
            className={`absolute -top-12 z-10 flex rounded-full bg-white px-1 shadow-[0_2px_14px_rgba(11,20,26,0.25)] ${
              own ? "right-0" : "left-0"
            }`}
          >
            {REACTIONS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => reagir(e)}
                aria-pressed={e === mienne}
                className={`flex h-11 w-10 items-center justify-center text-[22px] transition-transform active:scale-125 ${
                  e === mienne ? "rounded-full bg-black/10" : ""
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        )}
        {reactions.length > 0 && (
          <div className={`absolute -bottom-4 flex gap-1 ${own ? "right-2" : "left-2"}`}>
            {reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                disabled={!onReact}
                onClick={() => reagir(r.emoji)}
                aria-label={`${r.emoji} ${r.count}${r.mine ? ", ta réaction : la retirer" : ""}`}
                className={`flex h-6 items-center gap-0.5 rounded-full border bg-white px-1.5 text-[13px] leading-none text-[#111b21] shadow-[0_1px_2px_rgba(11,20,26,0.15)] ${
                  r.mine ? "border-[#0a1230]" : "border-black/10"
                }`}
              >
                {r.emoji}
                {r.count > 1 && <span className="text-[11px] font-semibold tabular-nums">{r.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {!own && bouton}
    </div>
  );
}
