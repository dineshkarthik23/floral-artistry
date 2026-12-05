export default function ProductsLoading() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
      <div className="h-12 w-2/3 animate-pulse rounded bg-[var(--blush)]" />
      <div className="mt-10 h-16 animate-pulse rounded-2xl bg-[var(--blush)]" />
      <div className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index}>
            <div className="aspect-[4/5] animate-pulse rounded-[2rem] bg-[var(--blush)]" />
            <div className="mt-4 h-5 w-2/3 animate-pulse rounded bg-[var(--blush)]" />
          </div>
        ))}
      </div>
    </main>
  );
}
