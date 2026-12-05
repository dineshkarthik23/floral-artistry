"use client";

import Link from "next/link";
import { useState } from "react";

import { BagIcon, CloseIcon, MenuIcon, UserIcon } from "@/components/Icons";
import { useCart } from "@/components/cart/CartProvider";

const navigation = [
  { label: "Shop", href: "/products" },
  { label: "Collections", href: "/categories" },
  { label: "Our story", href: "#story" },
  { label: "Journal", href: "#journal" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { itemCount, hydrated } = useCart();

  return (
    <header className="relative z-20 border-b border-[var(--line)] bg-[var(--ivory)]/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          href="/"
          className="group flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)]"
          onClick={() => setMenuOpen(false)}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--gold)] font-serif text-sm text-[var(--brown)] transition-transform group-hover:rotate-6">
            FA
          </span>
          <span className="font-serif text-xl tracking-[-0.03em] text-[var(--ink)]">
            Floral Artistry
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
          {navigation.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 text-[var(--ink)]">
          <Link
            href="/api/auth/signin"
            aria-label="Account and login"
            className="hidden rounded-full p-3 transition-colors hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] sm:block"
          >
            <UserIcon />
          </Link>
          <Link
            href="/cart"
            aria-label="Shopping bag"
            className="relative rounded-full p-3 transition-colors hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
          >
            <BagIcon />
            {hydrated && itemCount > 0 ? (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brown)] px-1 text-[10px] font-semibold leading-none text-[var(--ivory)]" aria-label={`${itemCount} items in cart`}>
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-full p-3 transition-colors hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] lg:hidden"
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--line)] bg-[var(--ivory)] px-5 py-5 lg:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="border-b border-[var(--line)] py-4 font-serif text-2xl text-[var(--ink)]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/api/auth/signin"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 py-4 text-sm text-[var(--muted)]"
            >
              <UserIcon size={18} /> Account / login
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
