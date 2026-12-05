import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";

export const instant = false;

const navigation = [
  { label: "Dashboard", href: "/admin" },
  { label: "Products", href: "/admin/products" },
  { label: "Categories", href: "/admin/categories" },
  { label: "Orders", href: "/admin/orders" },
];

async function protectAdminRoute() {
  try {
    await requireAdmin();
  } catch (error) {
    const authorizationError = getAuthorizationError(error);

    if (authorizationError?.status === 401) {
      redirect("/api/auth/signin?callbackUrl=%2Fadmin");
    }

    if (authorizationError?.status === 403) {
      redirect("/");
    }

    throw error;
  }
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await protectAdminRoute();

  return (
    <div className="min-h-[calc(100vh-76px)] bg-[var(--background)]">
      <div className="mx-auto flex max-w-[1600px] flex-col lg:flex-row">
        <aside className="border-b border-[var(--line)] bg-[var(--paper)] lg:min-h-[calc(100vh-76px)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="px-5 py-6 sm:px-8 lg:sticky lg:top-0 lg:px-6 lg:py-10">
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-dark)]">
                Store studio
              </p>
              <p className="mt-2 font-serif text-2xl tracking-[-0.04em] text-[var(--ink)]">
                Manage Store
              </p>
            </div>

            <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1">
              {navigation.map((item, index) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={index === 0 ? "page" : undefined}
                  className={`rounded-xl px-4 py-3 text-sm transition-colors ${
                    index === 0
                      ? "bg-[var(--blush)] font-medium text-[var(--ink)]"
                      : "text-[var(--muted)] hover:bg-[var(--blush)] hover:text-[var(--ink)]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
