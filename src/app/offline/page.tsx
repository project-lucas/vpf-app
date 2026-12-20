export const metadata = { title: "Hors ligne — VPF" };

export default function OfflinePage() {
  return (
    <main className="ed ed-terrain flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      {/* le ballon à plat : gardé en cache par le service worker */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jeu/ballon-0.webp" alt="" width={256} height={256} className="h-[150px] w-[150px]" />
      <h1 className="ed-display mt-4 text-[38px]">Hors ligne</h1>
      <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-meta">
        Pas de connexion pour le moment. Reviens dès que tu as du réseau, rien n&apos;est perdu.
      </p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- rechargement dur volontaire pour retenter la connexion */}
      <a href="/" className="ed-btn ed-btn-rouge mt-6 px-8">
        Réessayer
      </a>
    </main>
  );
}
