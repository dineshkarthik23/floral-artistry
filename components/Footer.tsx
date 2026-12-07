import Link from "next/link";
import Image from "next/image";

export function Footer() {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--ink)] text-[var(--ivory)]">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
        <div className="text-center">
          <div className="flex items-center justify-center gap-3">
            <Image src="/images/floral-artistry-logo.png" alt="" width={52} height={52} className="h-[52px] w-[52px] overflow-hidden rounded-full border border-[var(--gold)] object-cover" />
            <p className="font-serif text-3xl tracking-[-0.04em]">Floral Artistry</p>
          </div>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[var(--sand)]">
            Turning your beautiful memories into everlasting treasures, one bloom at a time.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="mt-9 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-sm text-[var(--sand)]">
          <Link href="/" className="transition-colors hover:text-white">Home</Link>
          <Link href="/categories" className="transition-colors hover:text-white">Collections</Link>
          <Link href="/#about-us" className="transition-colors hover:text-white">About Us</Link>
          <Link href="/#contact-us" className="transition-colors hover:text-white">Contact Us</Link>
          <a href="https://www.instagram.com/_floralartistry._/" target="_blank" rel="noreferrer" className="transition-colors hover:text-white">Instagram ↗</a>
        </nav>

        <div className="mt-10 border-t border-white/15 pt-5 text-xs text-[var(--sand)]">
          <div className="flex flex-col gap-2 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <span>© 2026 Floral Artistry. All rights reserved.</span>
            <span>Made with love in India</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
