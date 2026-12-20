/** Pendant qu'un onglet se charge : sa silhouette, la même pour tous. */
export default function Loading() {
  return (
    <div className="animate-pulse" role="status" aria-label="Chargement">
      <div className="h-1 w-16 -skew-x-[18deg] bg-tan" />
      <div className="mt-3 h-9 w-52 rounded-xl bg-tan" />
      <div className="mt-2.5 h-4 w-36 rounded-full bg-tan" />
      <div className="mt-6 h-48 rounded-[26px] bg-tan" />
      <div className="mt-5 divide-y divide-hair">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-3.5">
            <div className="h-11 w-11 rounded-full bg-tan" />
            <div className="flex-1 space-y-2">
              <div className="h-5 w-2/3 rounded-lg bg-tan" />
              <div className="h-3.5 w-1/3 rounded-full bg-tan" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
