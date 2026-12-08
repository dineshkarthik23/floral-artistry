"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useCart } from "@/components/cart/CartProvider";
import type { CartItem } from "@/types/cart";
import { normalizeProductImages } from "@/backend/utils/product-images";

type CurrentProduct = {
  id: string;
  name: string;
  pricePaise: number;
  stock: number;
  imageUrl?: string;
};

type ProductResponse = {
  success: boolean;
  message?: string;
  data?: {
    _id: string;
    name: string;
    pricePaise: number;
    stock: number;
    images?: unknown;
    image?: unknown;
    imageUrl?: unknown;
  };
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function CurrentProductImage({ item, product }: { item: CartItem; product?: CurrentProduct }) {
  const [hasError, setHasError] = useState(false);
  const imageUrl = product?.imageUrl ?? item.image;

  if (!imageUrl || hasError) {
    return <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[var(--blush)] font-serif text-xl text-[var(--brown)]" role="img" aria-label={`No image available for ${product?.name ?? item.name ?? "cart item"}`}>FA</div>;
  }

  return <Image src={imageUrl} alt={product?.name ?? item.name ?? "Cart item"} width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl object-cover" onError={() => setHasError(true)} />;
}

function LoadingCart() {
  return <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24"><div className="h-12 w-1/2 animate-pulse rounded bg-[var(--blush)]" /><div className="mt-10 space-y-4"><div className="h-28 animate-pulse rounded-2xl bg-[var(--blush)]" /><div className="h-28 animate-pulse rounded-2xl bg-[var(--blush)]" /></div></main>;
}

function EmptyCart() {
  return <main className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8 lg:py-32"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Your collection</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">Your cart is waiting.</h1><p className="mx-auto mt-5 max-w-md text-sm leading-6 text-[var(--muted)]">Pieces you choose will stay here while you find the one that feels like yours.</p><Link href="/products" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)]">Continue shopping</Link></main>;
}

export function CartView() {
  const { items, hydrated, updateQuantity, removeItem, clearCart } = useCart();
  const [products, setProducts] = useState<Record<string, CurrentProduct | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;

    if (items.length === 0) {
      return;
    }

    const controller = new AbortController();

    async function loadCurrentProducts() {
      try {
        const results = await Promise.all(
          items.map(async (item) => {
            const response = await fetch(`/api/products/${item.productId}`, { signal: controller.signal });
            if (response.status === 404) return [item.productId, null] as const;
            const payload = (await response.json()) as ProductResponse;
            if (!response.ok || !payload.success || !payload.data) throw new Error(payload.message ?? "Unable to refresh cart items");
            const images = normalizeProductImages(payload.data);
            const image = images.find((entry) => entry.isPrimary) ?? images[0];
            return [item.productId, { id: payload.data._id, name: payload.data.name, pricePaise: payload.data.pricePaise, stock: payload.data.stock, imageUrl: image?.url }] as const;
          })
        );

        if (!controller.signal.aborted) {
          setProducts(Object.fromEntries(results));
          setError(null);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Unable to refresh cart items");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCurrentProducts();
    return () => controller.abort();
  }, [hydrated, items]);

  const subtotalPaise = useMemo(() => items.reduce((total, item) => {
    const product = products[item.productId];
    if (!product || product.stock <= 0) return total;
    return total + product.pricePaise * Math.min(item.quantity, product.stock);
  }, 0), [items, products]);

  if (!hydrated) return <LoadingCart />;
  if (items.length === 0) return <EmptyCart />;
  if (loading) return <LoadingCart />;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:px-12 lg:py-20">
      <div className="flex flex-col gap-3 border-b border-[var(--line)] pb-8 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Your collection</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">Shopping cart</h1></div><Link href="/products" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-8">Continue shopping</Link></div>
      {error ? <div className="mt-8 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">{error}</div> : null}
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="space-y-4">
          {items.map((item) => {
            const product = products[item.productId];
            const unavailable = !product;
            const outOfStock = product?.stock === 0;
            const displayedQuantity = product && product.stock > 0 ? Math.min(item.quantity, product.stock) : item.quantity;
            return <article key={item.productId} className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 sm:flex sm:items-center sm:gap-5 sm:p-5"><CurrentProductImage item={item} product={product ?? undefined} /><div className="mt-4 min-w-0 flex-1 sm:mt-0"><div className="flex items-start justify-between gap-4"><div><h2 className="font-serif text-xl text-[var(--ink)]">{product?.name ?? item.name ?? "Unavailable product"}</h2>{unavailable ? <p className="mt-1 text-sm text-[#7d4037]">This product is no longer available.</p> : outOfStock ? <p className="mt-1 text-sm text-[#7d4037]">Currently out of stock.</p> : product.stock < item.quantity ? <p className="mt-1 text-sm text-[var(--brown)]">Only {product.stock} available; quantity adjusted for subtotal.</p> : null}</div><button type="button" onClick={() => removeItem(item.productId)} className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Remove</button></div>{product ? <p className="mt-2 text-sm text-[var(--muted)]">{currencyFormatter.format(product.pricePaise / 100)} each</p> : null}<div className="mt-4 flex items-center justify-between gap-4"><div className="flex h-10 items-center rounded-full border border-[var(--line-strong)]"><button type="button" disabled={unavailable || outOfStock || displayedQuantity <= 1} onClick={() => updateQuantity(item.productId, displayedQuantity - 1)} aria-label={`Decrease quantity for ${product?.name ?? item.name ?? "item"}`} className="h-full w-9 text-lg text-[var(--brown)] disabled:opacity-35">−</button><span className="w-8 text-center text-sm text-[var(--ink)]">{displayedQuantity}</span><button type="button" disabled={unavailable || outOfStock || displayedQuantity >= (product?.stock ?? 0)} onClick={() => updateQuantity(item.productId, displayedQuantity + 1)} aria-label={`Increase quantity for ${product?.name ?? item.name ?? "item"}`} className="h-full w-9 text-lg text-[var(--brown)] disabled:opacity-35">+</button></div><p className="text-sm font-medium text-[var(--ink)]">{product && !outOfStock ? currencyFormatter.format(product.pricePaise * displayedQuantity / 100) : "Unavailable"}</p></div></div></article>;
          })}
          <button type="button" onClick={clearCart} className="pt-2 text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Clear cart</button>
        </div>
        <aside className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-7"><h2 className="font-serif text-2xl text-[var(--ink)]">Summary</h2><div className="mt-6 flex items-center justify-between border-t border-[var(--line)] pt-5 text-base"><span className="text-[var(--muted)]">Subtotal</span><strong className="font-medium text-[var(--ink)]">{currencyFormatter.format(subtotalPaise / 100)}</strong></div><p className="mt-4 text-xs leading-5 text-[var(--muted)]">Final prices and availability are confirmed securely at checkout.</p><Link href="/checkout" className="mt-7 inline-flex min-h-13 w-full items-center justify-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)]">Proceed to checkout</Link></aside>
      </div>
    </main>
  );
}
