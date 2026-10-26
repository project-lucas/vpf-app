/**
 * Un message qui CLÔT un échange n'attend pas de réponse : « ok », « merci »,
 * « oui », « à demain », un pouce. Le coach demande « dispo demain 18 h ? »,
 * le joueur répond « oui » — la conversation est finie, personne n'a à
 * relancer.
 *
 * Cette règle est le premier filtre, immédiat, sans modèle. Jarvis repasse
 * derrière avec le contexte du fil (`jarvis-replies.ts`) : il confirme
 * (brouillon `dismissed`) ou, si ce « oui » répondait à « tu as mal ? »,
 * prépare quand même une réponse (brouillon `pending`), qui l'emporte sur
 * cette règle.
 */

/** Au-delà, ce n'est plus un simple accusé de réception. */
const MAX_CLOSING_CHARS = 60;

/** Mots et formules qui, seuls ou assemblés, ferment un échange. */
const CLOSING_TOKENS = new Set([
  "ok", "okay", "oki", "okk", "okok", "kk",
  "oui", "ouais", "ouep", "yes", "yep", "si",
  "non", "nan", "nope",
  "d'accord", "daccord", "dac", "dacc", "dak",
  "ca marche", "ça marche", "ca roule", "ça roule", "ca me va", "ça me va",
  "merci", "mrc", "merci beaucoup", "merci coach", "merci bien", "un grand merci",
  "super", "parfait", "top", "nickel", "genial", "cool", "bien", "tres bien", "impeccable", "impec",
  "bien recu", "recu", "c'est note", "note", "compris", "bien compris", "entendu", "vu",
  "pas de souci", "pas de soucis", "pas de probleme", "pas de problemes", "aucun probleme", "aucun souci",
  "a demain", "a plus", "a bientot", "a tout a l'heure", "a lundi", "a mardi", "a mercredi", "a jeudi",
  "a vendredi", "a samedi", "a dimanche", "a ce soir", "a tout de suite",
  "bonne soiree", "bonne journee", "bonne nuit", "bon week-end", "bon weekend", "bonne semaine", "bon courage",
  "je serai la", "je serais la", "present", "presente", "je viens", "on fait comme ca", "on fait ca",
  "c'est bon", "c bon", "cest bon", "ca marche merci", "ok merci", "oui merci", "ok super", "ok parfait",
  "ok coach", "oui coach", "bien sur", "avec plaisir", "de rien", "pareillement", "toi aussi", "vous aussi",
]);

/** Emojis qui, seuls, valent un pouce. */
const CLOSING_EMOJI = /^[\s👍👌🙏✅💪🔥❤️🧡💙👏😊🙂😉🤝✌️🙌]+$/u;

/**
 * Normalise pour la comparaison : minuscules, sans accents, sans ponctuation
 * ni emojis, espaces simples.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Component}]/gu, " ")
    .replace(/[!?.,;:…()"«»]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Le message ferme-t-il l'échange ? Vrai pour un texte court fait seulement
 * de formules d'acquiescement, de remerciement ou d'au revoir (une ou
 * plusieurs : « ok merci », « oui à demain »). Un message avec une pièce
 * jointe (vocal, photo) demande toujours un regard.
 */
export function isClosingMessage(body: string, attachmentKind: string | null = null): boolean {
  if (attachmentKind) return false;
  const raw = body.trim();
  if (!raw) return false;
  if (CLOSING_EMOJI.test(raw)) return true;
  if (raw.length > MAX_CLOSING_CHARS) return false;

  const text = normalize(raw);
  if (!text) return true; // il ne restait que des emojis ou de la ponctuation
  if (CLOSING_TOKENS.has(text)) return true;

  // une suite de formules connues (« ok merci à demain ») : on avance
  // gloutonnement en essayant d'abord les formules les plus longues
  const words = text.split(" ");
  let i = 0;
  while (i < words.length) {
    let matched = 0;
    for (let len = Math.min(4, words.length - i); len >= 1; len -= 1) {
      if (CLOSING_TOKENS.has(words.slice(i, i + len).join(" "))) {
        matched = len;
        break;
      }
    }
    if (matched === 0) return false;
    i += matched;
  }
  return true;
}
