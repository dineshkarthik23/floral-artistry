import { connection } from "next/server";
import Link from "next/link";

import { getAllCategories } from "@/backend/services/category.service";
import { getAllProducts } from "@/backend/services/product.service";
import { ProductCard } from "@/components/ProductCard";
import { SectionHeading } from "@/components/SectionHeading";

export const instant = false;

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ProductSort = "newest" | "price-asc" | "price-desc";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function getParam(
  params: Record<string, string | string[] | undefined>,
  key: string
) {
  const value = params[key];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function serializeProduct(product: unknown) {
  const record = product as {
    _id: unknown;
    name: string;
    pricePaise: number;
    stock: number;
    images?: Array<{ url: string; isPrimary: boolean }>;
    category?: { name?: string } | null;
  };
  const image = record.images?.find((item) => item.isPrimary) ?? record.images?.[0];

  return {
    id: String(record._id),
    name: record.name,
    pricePaise: record.pricePaise,
    stock: record.stock,
    imageUrl: image?.url,
    categoryName: record.category?.name ?? "Floral Artistry",
  };
}

function buildQuery(params: {
  search?: string;
  category?: string;
  sort?: string;
  page?: number;
}) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.category) query.set("category", params.category);
  if (params.sort && params.sort !== "newest") query.set("sort", params.sort);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const value = query.toString();
  return value ? `/products?${value}` : "/products";
}

export default async function ProductsPage({ searchParams }: PageProps) {
  await connection();

  const params = await searchParams;
  const search = getParam(params, "search").trim();
  const category = getParam(params, "category");
  const requestedSort = getParam(params, "sort");
  const sort: ProductSort =
    requestedSort === "price-asc" || requestedSort === "price-desc"
      ? requestedSort
      : "newest";
  const parsedPage = Number(getParam(params, "page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  let categoryDocuments: Awaited<ReturnType<typeof getAllCategories>>;
  let productResult: Awaited<ReturnType<typeof getAllProducts>>;

  try {
    [categoryDocuments, productResult] = await Promise.all([
      getAllCategories(),
      getAllProducts(page, 12, search, category, false, sort),
    ]);
  } catch (error) {
    console.error("Shop page data error:", error);
    return <main className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">The collection</p><h1 className="mt-3 font-serif text-4xl text-[var(--ink)]">The studio is taking a quiet moment.</h1><p className="mx-auto mt-5 max-w-md text-sm leading-6 text-[var(--muted)]">We could not load the pieces right now. Please try again shortly.</p><Link href="/products" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)]">Try again</Link></main>;
  }

  const products = productResult.products.map(serializeProduct);

  return (
    <div className="overflow-hidden">
        <section className="border-b border-[var(--line)] bg-[var(--paper)]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
            <SectionHeading
              eyebrow="The collection"
              title="Objects with a little soul."
              description="Explore the pieces currently available from the Floral Artistry studio. Each one is poured, polished and finished by hand."
            />

            <form method="get" className="mt-10 grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--ivory)] p-4 sm:grid-cols-[1fr_auto_auto]">
              <label htmlFor="product-search" className="sr-only">Search products by name</label>
              <input id="product-search" name="search" type="search" defaultValue={search} placeholder="Search by product name" className="min-h-12 rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-5 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" />
              <label htmlFor="product-category" className="sr-only">Filter by category</label>
              <select id="product-category" name="category" defaultValue={category} className="min-h-12 rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-5 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]">
                <option value="">All collections</option>
                {categoryDocuments.map((item) => <option key={String(item._id)} value={String(item._id)}>{item.name}</option>)}
              </select>
              <label htmlFor="product-sort" className="sr-only">Sort products</label>
              <select id="product-sort" name="sort" defaultValue={sort} className="min-h-12 rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-5 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]">
                <option value="newest">Newest</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
              </select>
              <button type="submit" className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--brown)] sm:col-span-3">Apply filters</button>
            </form>
          </div>
        </section>

        <main id="products" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Floral Artistry</p><h1 className="mt-2 font-serif text-4xl tracking-[-0.05em] text-[var(--ink)]">Shop all pieces</h1></div>
            <p className="text-sm text-[var(--muted)]">{productResult.pagination.total} {productResult.pagination.total === 1 ? "piece" : "pieces"}</p>
          </div>

          {products.length > 0 ? <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product.id} name={product.name} category={product.categoryName} price={currencyFormatter.format(product.pricePaise / 100)} imageUrl={product.imageUrl} href={`/products/${product.id}`} outOfStock={product.stock <= 0} />)}</div> : <div className="mt-10 rounded-2xl border border-dashed border-[var(--line-strong)] px-6 py-20 text-center"><p className="font-serif text-3xl text-[var(--ink)]">No pieces found.</p><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--muted)]">Try a different name or collection, or clear the filters to see every available piece.</p><Link href="/products" className="mt-7 inline-flex min-h-12 items-center rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)]">Clear filters</Link></div>}

          {productResult.pagination.totalPages > 1 ? <nav aria-label="Product pages" className="mt-14 flex items-center justify-between border-t border-[var(--line)] pt-6"><Link aria-disabled={page <= 1} href={buildQuery({ search, category, sort, page: page - 1 })} className={`rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>Previous</Link><span className="text-sm text-[var(--muted)]">Page {productResult.pagination.page} of {productResult.pagination.totalPages}</span><Link aria-disabled={page >= productResult.pagination.totalPages} href={buildQuery({ search, category, sort, page: page + 1 })} className={`rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] ${page >= productResult.pagination.totalPages ? "pointer-events-none opacity-40" : ""}`}>Next</Link></nav> : null}
        </main>
    </div>
  );
}
