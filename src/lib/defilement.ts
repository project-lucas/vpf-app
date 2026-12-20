// Verrou de défilement de la page, compté : deux fenêtres peuvent se chevaucher
// (la fête s'ouvre par-dessus la séance qui se ferme). Si chacune remettait
// « la valeur d'avant », la dernière partie reposerait un `hidden` pour de bon.

let verrous = 0;
let avant = "";

/** Bloque le défilement de l'arrière-plan ; rend la fonction qui le libère. */
export function verrouillerDefilement(): () => void {
  if (verrous === 0) {
    avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  verrous += 1;
  let libere = false;
  return () => {
    if (libere) return;
    libere = true;
    verrous -= 1;
    if (verrous === 0) document.body.style.overflow = avant;
  };
}
