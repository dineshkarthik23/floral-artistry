"use client";

import { useEffect, useState } from "react";

import { CategoryModal } from "@/app/admin/categories/AddCategoryModal";
import { Button } from "@/components/Button";

type Category = {
  _id: string;
  name: string;
  description?: string;
  slug: string;
  image?: string;
  isActive: boolean;
  sortOrder: number;
};

type CategoriesResponse = {
  success: boolean;
  data?: Category[];
  message?: string;
};

type CategoryStatusTarget = {
  category: Category;
  action: "deactivate" | "reactivate";
};

type StatusResponse = {
  success: boolean;
  message?: string;
};

async function fetchCategories(signal?: AbortSignal) {
  const response = await fetch("/api/categories?includeInactive=true", { signal });
  const payload = (await response.json()) as CategoriesResponse;

  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message ?? "Unable to load categories");
  }

  return payload.data;
}

function CategoryImage({ category }: { category: Category }) {
  const [hasError, setHasError] = useState(false);

  if (!category.image || hasError) {
    return (
      <div
        className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[var(--blush)] font-serif text-xl text-[var(--brown)]"
        role="img"
        aria-label={`No image available for ${category.name}`}
      >
        FA
      </div>
    );
  }

  return (
    // Cloudinary is not configured as a next/image remote pattern yet.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={category.image}
      alt={category.name}
      className="h-20 w-20 shrink-0 rounded-2xl object-cover"
      onError={() => setHasError(true)}
    />
  );
}

function LoadingCards() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="flex gap-4 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5"
        >
          <div className="h-20 w-20 animate-pulse rounded-2xl bg-[var(--blush)]" />
          <div className="flex-1 space-y-3 pt-1">
            <div className="h-5 w-2/5 animate-pulse rounded bg-[var(--blush)]" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-[var(--blush)]" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--blush)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [statusTarget, setStatusTarget] = useState<CategoryStatusTarget | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCategories() {
      setLoading(true);
      setError(null);

      try {
        const data = await fetchCategories(controller.signal);
        setCategories(data);
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load categories"
        );
        setCategories([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadCategories();

    return () => controller.abort();
  }, []);

  async function handleCategorySaved(message: string) {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchCategories();
      setCategories(data);
      setIsAddOpen(false);
      setEditingCategory(null);
      setSuccessMessage(message);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The category was saved, but the list could not be refreshed"
      );
      throw requestError;
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusConfirm() {
    if (!statusTarget || statusUpdatingId) return;

    const { category, action } = statusTarget;
    setStatusUpdatingId(category._id);
    setError(null);

    try {
      const response = await fetch(`/api/categories/${category._id}`, {
        method: action === "deactivate" ? "DELETE" : "PATCH",
        ...(action === "reactivate"
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ isActive: true }),
            }
          : {}),
      });
      const payload = (await response.json()) as StatusResponse;

      if (!response.ok || !payload.success) {
        throw new Error(
          payload.message ??
            `Unable to ${action === "deactivate" ? "deactivate" : "reactivate"} category`
        );
      }

      const data = await fetchCategories();
      setCategories(data);
      setStatusTarget(null);
      setSuccessMessage(
        `${category.name} ${action === "deactivate" ? "deactivated" : "reactivated"} successfully.`
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update category status"
      );
    } finally {
      setStatusUpdatingId(null);
    }
  }

  function clearSearch() {
    setSearch("");
  }

  /*
   * The category GET endpoint intentionally returns active categories only.
   * Client-side filtering therefore never introduces inactive records.
   */
  const normalizedSearch = search.trim().toLowerCase();
  const filteredCategories = normalizedSearch
    ? categories.filter(
        (category) =>
          category.name.toLowerCase().includes(normalizedSearch) ||
          category.slug.toLowerCase().includes(normalizedSearch)
      )
    : categories;

  return (
    <div>
      {statusTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/40 px-5 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !statusUpdatingId) {
              setStatusTarget(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-status-title"
            className="w-full max-w-md rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-[0_24px_80px_rgba(45,39,36,0.2)] sm:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">
              Store workspace
            </p>
            <h2
              id="category-status-title"
              className="mt-2 font-serif text-3xl tracking-[-0.04em] text-[var(--ink)]"
            >
              {statusTarget.action === "deactivate"
                ? "Deactivate category?"
                : "Reactivate category?"}
            </h2>
            <p className="mt-4 text-sm leading-6 text-[var(--muted)]">
              {statusTarget.action === "deactivate" ? (
                <>
                  Are you sure you want to deactivate <strong className="text-[var(--ink)]">{statusTarget.category.name}</strong>? Existing product references will remain intact, but new products cannot be assigned to it until it is reactivated.
                </>
              ) : (
                <>
                  Are you sure you want to reactivate <strong className="text-[var(--ink)]">{statusTarget.category.name}</strong>? It will become available for new product assignments again.
                </>
              )}
            </p>
            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={Boolean(statusUpdatingId)}
                onClick={() => setStatusTarget(null)}
                className="min-h-12 rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(statusUpdatingId)}
                onClick={() => void handleStatusConfirm()}
                className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {statusUpdatingId
                  ? "Updating…"
                  : statusTarget.action === "deactivate"
                    ? "Deactivate"
                    : "Reactivate"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {isAddOpen || editingCategory ? (
        <CategoryModal
          mode={editingCategory ? "edit" : "add"}
          category={editingCategory ?? undefined}
          existingCategories={categories.map(({ _id, name }) => ({ _id, name }))}
          onClose={() => {
            setIsAddOpen(false);
            setEditingCategory(null);
          }}
          onSaved={handleCategorySaved}
        />
      ) : null}

      <div className="border-b border-[var(--line)] pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">
          Store workspace
        </p>
        <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-4xl tracking-[-0.05em] text-[var(--ink)] sm:text-5xl">
              Categories
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
              Keep the collection organized with clear, thoughtful groupings.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setIsAddOpen(true);
            }}
          >
            Add category
          </Button>
        </div>
      </div>

      {successMessage ? (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-[#9fbe9f]/50 bg-[#e4eee4] px-4 py-3 text-sm text-[#3f6944]" role="status">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-lg leading-none text-[#3f6944]"
            aria-label="Dismiss success message"
          >
            ×
          </button>
        </div>
      ) : null}

      <div className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="category-search" className="sr-only">
            Search categories by name or slug
          </label>
          <input
            id="category-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by category name or slug"
            className="min-h-12 flex-1 rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-5 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]"
          />
          {search ? (
            <button
              type="button"
              onClick={clearSearch}
              className="min-h-12 rounded-full border border-[var(--line-strong)] px-5 text-sm text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          className="mt-8 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-8">
        {loading ? <LoadingCards /> : null}

        {!loading && !error && filteredCategories.length === 0 ? (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-6 py-16 text-center">
            <p className="font-serif text-2xl text-[var(--ink)]">
              {normalizedSearch
                ? "No categories match that search."
                : "No categories yet."}
            </p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--muted)]">
              {normalizedSearch
                ? "Try another name or slug, or clear the search to see all active categories."
                : "Active categories created through the existing admin API will appear here."}
            </p>
          </div>
        ) : null}

        {!loading && filteredCategories.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredCategories.map((category) => (
              <article
                key={category._id}
                className="flex min-w-0 gap-4 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 transition-colors hover:border-[var(--gold)] hover:bg-[var(--ivory)]"
              >
                <CategoryImage category={category} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="font-serif text-2xl tracking-[-0.03em] text-[var(--ink)]">
                      {category.name}
                    </h2>
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                        category.isActive
                          ? "bg-[#e4eee4] text-[#3f6944]"
                          : "bg-[var(--blush)] text-[var(--brown)]"
                      }`}
                    >
                      {category.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-xs text-[var(--gold-dark)]">
                    /{category.slug}
                  </p>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--muted)]">
                    {category.description || "No description provided."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddOpen(false);
                      setEditingCategory(category);
                    }}
                    className="mt-4 rounded-full border border-[var(--line-strong)] px-4 py-2 text-xs font-medium text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
                  >
                    Edit category
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(statusUpdatingId)}
                    onClick={() =>
                      setStatusTarget({
                        category,
                        action: category.isActive ? "deactivate" : "reactivate",
                      })
                    }
                    className="ml-2 mt-4 rounded-full border border-[var(--line-strong)] px-4 py-2 text-xs font-medium text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {category.isActive ? "Deactivate" : "Reactivate"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
