/** Les trois barres du menu : `grand` en icône flottante, `clair` sur le voile du menu ouvert. */
export function Burger({ grand = false, clair = false }: { grand?: boolean; clair?: boolean }) {
  const barre = `block -skew-x-[18deg] transition-colors duration-200 ${
    grand ? "h-[5px] rounded-[1px]" : "h-[3px]"
  }`;
  const longue = `${barre} ${grand ? "w-[36px]" : "w-[22px]"} ${clair ? "bg-white" : "bg-ink"}`;
  return (
    <span aria-hidden className={`flex flex-col items-center ${grand ? "gap-[7px]" : "gap-[5px]"}`}>
      <i className={longue} />
      <i className={longue} />
      <i className={`${barre} ${grand ? "w-[22px] -translate-x-2" : "w-[14px] -translate-x-1"} bg-orange`} />
    </span>
  );
}
