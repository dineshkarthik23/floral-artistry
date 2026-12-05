import Link from "next/link";

import { InstagramIcon } from "@/components/Icons";

export function Footer() {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--ink)] text-[var(--ivory)]">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr_1.2fr] lg:px-12 lg:py-20">
        <div>
          <p className="font-serif text-3xl tracking-[-0.04em]">Floral Artistry</p>
          <p className="mt-5 max-w-xs text-sm leading-6 text-[var(--sand)]">
            Small-batch resin pieces made slowly, thoughtfully and with a little
            wonder.
          </p>
        </div>
        <div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-light)]">
            Explore
          </p>
          <div className="flex flex-col items-start gap-3 text-sm text-[var(--sand)]">
            <Link href="#collections" className="hover:text-white">Collections</Link>
            <Link href="#story" className="hover:text-white">Our story</Link>
            <Link href="#journal" className="hover:text-white">Journal</Link>
          </div>
        </div>
        <div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-light)]">
            Contact
          </p>
          <div className="flex flex-col gap-3 text-sm text-[var(--sand)]">
            <span>hello@floralartistry.in</span>
            <span>Monday — Friday, 10am — 6pm</span>
            <span>Made in India</span>
          </div>
        </div>
        <div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-light)]">
            Stay close
          </p>
          <p className="text-sm leading-6 text-[var(--sand)]">
            Notes on process, new pieces and the quiet beauty in between.
          </p>
          <Link
            href="#journal"
            aria-label="Follow Floral Artistry on Instagram"
            className="mt-5 inline-flex rounded-full border border-white/20 p-3 text-[var(--sand)] transition-colors hover:border-[var(--gold-light)] hover:text-white"
          >
            <InstagramIcon size={18} />
          </Link>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-3 border-t border-white/10 px-5 py-5 text-xs text-[var(--sand)] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <span>© 2026 Floral Artistry. Crafted with intention.</span>
        <span>Shipping and returns details coming soon.</span>
      </div>
    </footer>
  );
}
