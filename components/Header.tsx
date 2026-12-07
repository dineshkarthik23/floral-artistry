"use client";

import Link from "next/link";
import Image from "next/image";
import { getSession, signOut } from "next-auth/react";
import type { Session } from "next-auth";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { BagIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/Icons";
import { useCart } from "@/components/cart/CartProvider";

const navigation = [
  { label: "Home", href: "/" },
  { label: "Collections", href: "/categories" },
  { label: "About Us", href: "/#about-us" },
  { label: "Contact Us", href: "/#contact-us" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [search, setSearch] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { itemCount, hydrated } = useCart();
  const isAdmin = session?.user?.role === "admin";

  useEffect(() => { void getSession().then(setSession); }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProfileOpen(false);
      setMenuOpen(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    function closeOnOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function closeMenus() {
    setMenuOpen(false);
    setProfileOpen(false);
  }

  function handleSignOut() {
    closeMenus();
    window.dispatchEvent(new Event("floral-artistry:logout"));
    void signOut({ callbackUrl: "/" });
  }

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    if (!search.trim()) {
      event.preventDefault();
      return;
    }
    closeMenus();
  }

  return <header className="relative z-20 border-b border-[var(--line)] bg-[var(--ivory)]/95 backdrop-blur">
    <div className="mx-auto flex min-h-[84px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8 lg:px-12">
      <Link href="/" onClick={closeMenus} className="group flex shrink-0 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)]">
        <Image src="/images/floral-artistry-logo.png" alt="Floral Artistry" width={76} height={76} priority className="h-14 w-14 overflow-hidden rounded-full border border-[var(--gold)] object-cover sm:h-[76px] sm:w-[76px]" />
      </Link>
      <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
        {navigation.map((item) => <Link key={item.label} href={item.href} className="px-1 py-4 text-[0.95rem] text-[var(--muted)] transition-colors hover:text-[var(--ink)]">{item.label}</Link>)}
      </nav>
      <div className="flex shrink-0 items-center gap-1 text-[var(--ink)]">
        <form action="/products" method="get" onSubmit={submitSearch} className="hidden items-center rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-3 transition-colors focus-within:border-[var(--gold)] sm:flex">
          <label htmlFor="header-product-search" className="sr-only">Search products</label>
          <SearchIcon size={21} className="text-[var(--brown)]" />
          <input id="header-product-search" name="search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pieces" className="h-11 w-28 bg-transparent px-2 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--muted)] lg:w-36" />
        </form>
        <div ref={profileRef} className="relative py-1" onMouseEnter={() => setProfileOpen(true)} onMouseLeave={() => setProfileOpen(false)} onFocus={() => setProfileOpen(true)}>
          <button type="button" aria-label={session ? "Open profile menu" : "Open account menu"} aria-haspopup="menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)} onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); setProfileOpen(true); } }} className="rounded-full p-3.5 transition-colors hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"><UserIcon size={23} /></button>
          {profileOpen ? <ProfileMenu session={session} isAdmin={isAdmin} closeMenus={closeMenus} handleSignOut={handleSignOut} /> : null}
        </div>
        <Link href="/cart" aria-label="Shopping bag" className="relative rounded-full p-3.5 transition-colors hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"><BagIcon size={23} />{hydrated && itemCount > 0 ? <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brown)] px-1 text-[10px] font-semibold leading-none text-[var(--ivory)]" aria-label={`${itemCount} items in cart`}>{itemCount > 99 ? "99+" : itemCount}</span> : null}</Link>
        <button type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="rounded-full p-3.5 transition-colors hover:bg-[var(--blush)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] lg:hidden">{menuOpen ? <CloseIcon size={23} /> : <MenuIcon size={23} />}</button>
      </div>
    </div>
    {menuOpen ? <nav aria-label="Mobile navigation" className="border-t border-[var(--line)] bg-[var(--ivory)] px-5 py-5 lg:hidden"><div className="mx-auto flex max-w-7xl flex-col gap-1">
      <form action="/products" method="get" onSubmit={submitSearch} className="mb-3 flex items-center rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-4 focus-within:border-[var(--gold)]"><label htmlFor="mobile-product-search" className="sr-only">Search products</label><SearchIcon size={20} className="text-[var(--brown)]" /><input id="mobile-product-search" name="search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pieces" className="h-12 w-full bg-transparent px-3 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--muted)]" /></form>
      {navigation.map((item) => <Link key={item.label} href={item.href} onClick={closeMenus} className="border-b border-[var(--line)] py-4 font-serif text-2xl text-[var(--ink)]">{item.label}</Link>)}
      {session ? <>{!isAdmin ? <><Link href="/account/orders" onClick={closeMenus} className="border-b border-[var(--line)] py-4 text-sm text-[var(--muted)]">My Orders</Link><Link href="/account/addresses" onClick={closeMenus} className="border-b border-[var(--line)] py-4 text-sm text-[var(--muted)]">My Addresses</Link></> : null}<Link href={isAdmin ? "/admin" : "/account"} onClick={closeMenus} className="flex items-center gap-2 border-b border-[var(--line)] py-4 text-sm text-[var(--muted)]"><UserIcon size={19} /> {isAdmin ? "Admin Dashboard" : "My Account"}</Link><button type="button" onClick={handleSignOut} className="flex items-center gap-2 py-4 text-left text-sm text-[var(--muted)]"><UserIcon size={19} /> Sign out</button></> : <><Link href="/login" onClick={closeMenus} className="border-b border-[var(--line)] py-4 text-sm text-[var(--muted)]">Sign in</Link><Link href="/register" onClick={closeMenus} className="py-4 text-sm text-[var(--muted)]">Create account</Link></>}
    </div></nav> : null}
  </header>;
}

function ProfileMenu({ session, isAdmin, closeMenus, handleSignOut }: { session: Session | null; isAdmin: boolean; closeMenus: () => void; handleSignOut: () => void }) {
  return <div role="menu" aria-label="Profile menu" className="absolute right-0 top-full z-30 w-56 pt-2"><div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-2 shadow-[0_16px_40px_rgba(45,39,36,0.12)]">{session ? isAdmin ? <><MenuLink href="/admin" onClick={closeMenus}>Admin Dashboard</MenuLink><MenuLink href="/account" onClick={closeMenus}>My Account</MenuLink><MenuButton onClick={handleSignOut}>Sign out</MenuButton></> : <><MenuLink href="/account" onClick={closeMenus}>My Account</MenuLink><MenuLink href="/account" onClick={closeMenus}>Profile Details</MenuLink><MenuLink href="/account/orders" onClick={closeMenus}>My Orders</MenuLink><MenuLink href="/account/addresses" onClick={closeMenus}>My Addresses</MenuLink><MenuButton onClick={handleSignOut}>Sign out</MenuButton></> : <><MenuLink href="/login" onClick={closeMenus}>Sign in</MenuLink><MenuLink href="/register" onClick={closeMenus}>Create account</MenuLink></>}</div></div>;
}

function MenuLink({ href, onClick, children }: { href: string; onClick: () => void; children: string }) { return <Link href={href} role="menuitem" onClick={onClick} className="block rounded-xl px-3 py-2.5 text-sm text-[var(--muted)] hover:bg-[var(--blush)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--gold)]">{children}</Link>; }
function MenuButton({ onClick, children }: { onClick: () => void; children: string }) { return <button type="button" role="menuitem" onClick={onClick} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-[var(--muted)] hover:bg-[var(--blush)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--gold)]">{children}</button>; }
