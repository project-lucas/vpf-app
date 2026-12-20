import { revalidatePath } from "next/cache";

/** Les écrans du joueur qui se recalculent dès qu'il fait quelque chose :
 *  XP, série, radar, quêtes, records et trophées viennent des mêmes données. */
const ECRANS = ["/planning", "/seances", "/carte", "/dashboard", "/challenges", "/parametres"];

export function revaliderJoueur() {
  for (const ecran of ECRANS) revalidatePath(ecran);
}
