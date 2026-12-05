"use client";

import { useState } from "react";

export function PurchasePanel({ stock }: { stock: number }) {
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const outOfStock = stock <= 0;

  function decrease() {
    setQuantity((current) => Math.max(1, current - 1));
    setMessage(null);
  }

  function increase() {
    setQuantity((current) => Math.min(stock, current + 1));
    setMessage(null);
  }

  return (
    <div className="mt-8 border-t border-[var(--line)] pt-8">
      <div className="flex flex-wrap items-center gap-5">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-dark)]">Quantity</p>
          <div className="flex h-12 items-center rounded-full border border-[var(--line-strong)]">
            <button type="button" onClick={decrease} disabled={outOfStock || quantity <= 1} aria-label="Decrease quantity" className="h-full w-11 text-lg text-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-35">−</button>
            <span className="w-8 text-center text-sm text-[var(--ink)]" aria-live="polite">{quantity}</span>
            <button type="button" onClick={increase} disabled={outOfStock || quantity >= stock} aria-label="Increase quantity" className="h-full w-11 text-lg text-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-35">+</button>
          </div>
        </div>
        <div className="pt-5 text-sm text-[var(--muted)]">{outOfStock ? "Currently sold out" : `${stock} available`}</div>
      </div>

      <button type="button" disabled={outOfStock} onClick={() => setMessage("Cart functionality is coming soon.")} className="mt-6 min-h-14 w-full rounded-full bg-[var(--ink)] px-7 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-50">{outOfStock ? "Sold out" : "Add to cart (coming soon)"}</button>
      {message ? <p className="mt-3 text-center text-sm text-[var(--muted)]" role="status">{message}</p> : null}
    </div>
  );
}
