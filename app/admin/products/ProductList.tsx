"use client";

import { FormEvent, useEffect, useState } from "react";

type ProductImage = {
  url: string;
  publicId: string;
  isPrimary: boolean;
};

type Product = {
  _id: string;
  name: string;
  category?: {
    name: string;
    slug: string;
  } | null;
  images: ProductImage[];
  pricePaise: number;
  stock: number;
  isActive: boolean;
};

type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

type ProductsResponse = {
  success: boolean;
  data?: Product[];
  pagination?: Pagination;
  message?: string;
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function ProductImage({ product }: { product: Product }) {
  const [hasError, setHasError] = useState(false);
  const image =
    product.images.find((productImage) => productImage.isPrimary) ??
    product.images[0];

  if (!image || hasError) {
    return (
      <div
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--blush)] font-serif text-lg text-[var(--brown)]"
        role="img"
        aria-label={`No image available for ${product.name}`}
      >
        FA
      </div>
    );
  }

  return (
    // Cloudinary is not configured as a next/image remote pattern yet.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.url}
      alt={product.name}
      className="h-14 w-14 shrink-0 rounded-xl object-cover"
      onError={() => setHasError(true)}
    />
  );
}

function LoadingRows() {
  return (
    <div className="divide-y divide-[var(--line)]">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <div className="h-14 w-14 animate-pulse rounded-xl bg-[var(--blush)]" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/5 animate-pulse rounded bg-[var(--blush)]" />
            <div className="h-3 w-1/4 animate-pulse rounded bg-[var(--blush)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });

      if (search) {
        params.set("search", search);
      }

      try {
        const response = await fetch(`/api/products?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json()) as ProductsResponse;

        if (!response.ok || !payload.success || !payload.data || !payload.pagination) {
          throw new Error(payload.message ?? "Unable to load products");
        }

        setProducts(payload.data);
        setPagination(payload.pagination);
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load products"
        );
        setProducts([]);
        setPagination(null);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadProducts();

    return () => controller.abort();
  }, [page, search]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  return (
    <div>
      <div className="border-b border-[var(--line)] pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">
          Store workspace
        </p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-4xl tracking-[-0.05em] text-[var(--ink)] sm:text-5xl">
              Products
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
              Browse the pieces currently available in your storefront.
            </p>
          </div>
          {pagination ? (
            <p className="text-sm text-[var(--muted)]">
              {pagination.total} {pagination.total === 1 ? "product" : "products"}
            </p>
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="product-search" className="sr-only">
          Search products by name
        </label>
        <input
          id="product-search"
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search products by name"
          className="min-h-12 flex-1 rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-5 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]"
        />
        <button
          type="submit"
          className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--brown)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
        >
          Search
        </button>
        {search ? (
          <button
            type="button"
            onClick={clearSearch}
            className="min-h-12 rounded-full border border-[var(--line-strong)] px-5 text-sm text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
          >
            Clear
          </button>
        ) : null}
      </form>

      {error ? (
        <div className="mt-8 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">
          {error}
        </div>
      ) : null}

      <div className="mt-8 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]">
        {loading ? <LoadingRows /> : null}

        {!loading && !error && products.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-serif text-2xl text-[var(--ink)]">
              {search ? "No products match that search." : "No products yet."}
            </p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--muted)]">
              {search
                ? "Try another product name or clear the search to see the full catalogue."
                : "Products created through the existing admin API will appear here."}
            </p>
          </div>
        ) : null}

        {!loading && products.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-[var(--line)] bg-[var(--ivory)] text-xs uppercase tracking-[0.16em] text-[var(--muted)]">
                <tr>
                  <th scope="col" className="px-5 py-4 font-medium">Product</th>
                  <th scope="col" className="px-5 py-4 font-medium">Category</th>
                  <th scope="col" className="px-5 py-4 font-medium">Price</th>
                  <th scope="col" className="px-5 py-4 font-medium">Stock</th>
                  <th scope="col" className="px-5 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {products.map((product) => (
                  <tr key={product._id} className="transition-colors hover:bg-[var(--ivory)]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-4">
                        <ProductImage product={product} />
                        <div className="min-w-0">
                          <p className="truncate font-serif text-lg text-[var(--ink)]">{product.name}</p>
                          <p className="mt-1 text-xs text-[var(--muted)]">ID: {product._id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-[var(--muted)]">
                      {product.category?.name ?? "Uncategorized"}
                    </td>
                    <td className="px-5 py-4 font-medium text-[var(--ink)]">
                      {currencyFormatter.format(product.pricePaise / 100)}
                    </td>
                    <td className="px-5 py-4 text-[var(--muted)]">{product.stock}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                          product.isActive
                            ? "bg-[#e4eee4] text-[#3f6944]"
                            : "bg-[var(--blush)] text-[var(--brown)]"
                        }`}
                      >
                        {product.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      {pagination && pagination.totalPages > 1 ? (
        <div className="mt-5 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((currentPage) => currentPage - 1)}
            className="rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-[var(--muted)]">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages || loading}
            onClick={() => setPage((currentPage) => currentPage + 1)}
            className="rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
