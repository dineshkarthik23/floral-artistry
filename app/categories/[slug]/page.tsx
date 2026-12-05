import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { getCategoryBySlug } from "@/backend/services/category.service";
import { getAllProducts } from "@/backend/services/product.service";
import { ProductCard } from "@/components/ProductCard";
import { SectionHeading } from "@/components/SectionHeading";

export const instant = false;

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const currencyFormatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

function getParam(params: Record<string, string | string[] | undefined>, key: string) {
  const value = params[key];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function serializeProduct(product: unknown) {
  const record = product as { _id: unknown; name: string; pricePaise: number; stock: number; images?: Array<{ url: string; isPrimary: boolean }>; category?: { name?: string } | null };
  const image = record.images?.find((item) => item.isPrimary) ?? record.images?.[0];
  return { id: String(record._id), name: record.name, pricePaise: record.pricePaise, stock: record.stock, imageUrl: image?.url, categoryName: record.category?.name ?? "Floral Artistry" };
}

function pageHref(slug: string, page: number) {
  return page > 1 ? `/categories/${slug}?page=${page}` : `/categories/${slug}`;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  return category ? { title: `${category.name} | Floral Artistry`, description: category.description } : { title: "Collection not found | Floral Artistry" };
}

export default async function CategoryDetailPage({ params, searchParams }: CategoryPageProps) {
  await connection();
  const { slug } = await params;
  const query = await searchParams;
  const category = await getCategoryBySlug(slug);

  if (!category) notFound();

  const requestedPage = Number(getParam(query, "page"));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = await getAllProducts(page, 12, "", String(category._id), false, "newest");
  const products = result.products.map(serializeProduct);

  return (
    <main className="overflow-hidden">
      <section className="border-b border-[var(--line)] bg-[var(--paper)]"><div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24"><Link href="/categories" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-8">All collections</Link><div className="mt-8"><SectionHeading eyebrow="Collection" title={category.name} description={category.description ?? "Pieces made with a little more soul."} /></div></div></section>
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        {products.length > 0 ? <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product.id} name={product.name} category={product.categoryName} price={currencyFormatter.format(product.pricePaise / 100)} imageUrl={product.imageUrl} href={`/products/${product.id}`} outOfStock={product.stock <= 0} />)}</div> : <div className="rounded-2xl border border-dashed border-[var(--line-strong)] px-6 py-20 text-center"><p className="font-serif text-3xl text-[var(--ink)]">No pieces in this collection yet.</p><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--muted)]">New works will appear here as they are finished in the studio.</p><Link href="/categories" className="mt-7 inline-flex min-h-12 items-center rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)]">Browse collections</Link></div>}
        {result.pagination.totalPages > 1 ? <nav aria-label="Collection product pages" className="mt-14 flex items-center justify-between border-t border-[var(--line)] pt-6"><Link href={pageHref(slug, page - 1)} aria-disabled={page <= 1} className={`rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>Previous</Link><span className="text-sm text-[var(--muted)]">Page {result.pagination.page} of {result.pagination.totalPages}</span><Link href={pageHref(slug, page + 1)} aria-disabled={page >= result.pagination.totalPages} className={`rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] ${page >= result.pagination.totalPages ? "pointer-events-none opacity-40" : ""}`}>Next</Link></nav> : null}
      </section>
    </main>
  );
}
