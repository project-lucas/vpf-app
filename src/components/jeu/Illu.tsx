import Image from "next/image";

/**
 * Illustration du jeu (Google Flow, détourée) : posée directement sur le fond,
 * jamais dans un carré. Décorative par défaut — le libellé est à côté.
 * Fichiers : /public/jeu/<nom>.webp, fabriqués par `scripts/icones-jeu.mjs`.
 */
export function Illu({
  nom,
  taille = 40,
  alt = "",
  className = "",
  priority = false,
  style,
}: {
  nom: string;
  taille?: number;
  alt?: string;
  className?: string;
  priority?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <Image
      src={`/jeu/${nom}.webp`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={taille}
      height={taille}
      // déjà en WebP 256 px : repasser par l'optimiseur ne ferait que coûter
      unoptimized
      priority={priority}
      draggable={false}
      className={`pointer-events-none shrink-0 select-none object-contain ${className}`}
      style={{ width: taille, height: taille, ...style }}
    />
  );
}
