import Link from "next/link";
import { connection } from "next/server";

import { getAllCategories } from "@/backend/services/category.service";
import { CloudinaryImage } from "@/components/CloudinaryImage";
import { SectionHeading } from "@/components/SectionHeading";

export const instant = false;

export default async function CategoriesPage() {
  await connection();

  let categories: Awaited<ReturnType<typeof getAllCategories>>;
  try {
    categories = await getAllCategories();
  } catch (error) {
    console.error("Collections page data error:", error);
    return <main className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">The collections</p><h1 className="mt-3 font-serif text-4xl text-[var(--ink)]">The studio is taking a quiet moment.</h1><p className="mx-auto mt-5 max-w-md text-sm leading-6 text-[var(--muted)]">We could not load the collections right now. Please try again shortly.</p><Link href="/categories" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)]">Try again</Link></main>;
  }

  return (
    <main className="overflow-hidden">
        <section className="border-b border-[var(--line)] bg-[var(--paper)]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
            <SectionHeading
              eyebrow="The collections"
              title="Find the feeling that belongs in your space."
              description="Explore the active collections from the Floral Artistry studio, shaped slowly and finished by hand."
            />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
          {categories.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <Link key={String(category._id)} href={`/categories/${category.slug}`} className="group block">
                  <article className="overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--paper)] transition-shadow duration-300 group-hover:shadow-[0_18px_50px_rgba(60,43,34,0.1)]">
                    <div className="relative aspect-[1.1] overflow-hidden bg-[var(--blush)]">
                      {category.image ? (
                        <CloudinaryImage src={category.image} alt={category.name} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                      ) : (
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.85),transparent_20%),linear-gradient(135deg,#d5c2b5,#8f6f62)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="p-6">
                      <h2 className="font-serif text-3xl tracking-[-0.04em] text-[var(--ink)]">{category.name}</h2>
                      {category.description ? <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{category.description}</p> : <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Discover pieces from this collection.</p>}
                      <span className="mt-5 inline-block text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-dark)]">Explore collection ↗</span>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--line-strong)] px-6 py-20 text-center">
              <p className="font-serif text-3xl text-[var(--ink)]">Collections are taking shape.</p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--muted)]">There are no active collections to show just yet. Please check back soon.</p>
            </div>
          )}
        </section>
    </main>
  );
}
