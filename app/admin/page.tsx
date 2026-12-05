import Link from "next/link";

const quickLinks = [
  {
    label: "Products",
    description: "Add and curate the pieces in your shop.",
    href: "/admin/products",
  },
  {
    label: "Categories",
    description: "Organize the collection with intention.",
    href: "/admin/categories",
  },
  {
    label: "Orders",
    description: "Order management will arrive in the next phase.",
    href: "/admin/orders",
  },
];

export default function AdminDashboardPage() {
  return (
    <div>
      <div className="border-b border-[var(--line)] pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">
          Admin dashboard
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-[-0.05em] text-[var(--ink)] sm:text-5xl">
          Welcome back to the studio.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
          Your store workspace is ready. Product, category and order management
          will be added here as each part of the shop takes shape.
        </p>
      </div>

      <section aria-labelledby="quick-links-heading" className="pt-10">
        <h2
          id="quick-links-heading"
          className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]"
        >
          Store workspace
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-6 transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)]"
            >
              <h3 className="font-serif text-2xl tracking-[-0.03em] text-[var(--ink)]">
                {item.label}
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                {item.description}
              </p>
              <span className="mt-6 inline-block text-sm font-medium text-[var(--brown)] transition-transform group-hover:translate-x-1">
                Open workspace →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
