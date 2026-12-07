"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import type { CustomerOrder } from "@/types/order";

const currencyFormatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const dateFormatter = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });

function formatPrice(paise: number) { return currencyFormatter.format(paise / 100); }
function formatDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "Date unavailable" : dateFormatter.format(date); }
function statusClass(status: string) { return ["paid", "delivered", "processing", "shipped"].includes(status) ? "bg-[#e4eee4] text-[#3f6944]" : ["failed", "cancelled", "refunded"].includes(status) ? "bg-[#f5e4df] text-[#7d4037]" : "bg-[var(--blush)] text-[var(--brown)]"; }
function StatusPill({ value }: { value: string }) { return <span className={`inline-flex rounded-full px-3 py-1 text-xs capitalize ${statusClass(value)}`}>{value.replaceAll("_", " ")}</span>; }

function ItemImage({ url, name }: { url?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[var(--blush)] font-serif text-xl text-[var(--brown)]" role="img" aria-label={`No image available for ${name}`}>FA</div>;
  return <Image src={url} alt={name} width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl object-cover" onError={() => setFailed(true)} />;
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrder() {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { signal: controller.signal });
        const payload = (await response.json()) as { success: boolean; message?: string; data?: CustomerOrder };
        if (response.status === 404) { setNotFound(true); return; }
        if (!response.ok || !payload.success || !payload.data) throw new Error(payload.message ?? "Unable to load this order");
        if (!controller.signal.aborted) setOrder(payload.data);
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Unable to load this order");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadOrder();
    return () => controller.abort();
  }, [orderId]);

  if (loading) return <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24"><div className="h-12 w-2/3 animate-pulse rounded bg-[var(--blush)]" /><div className="mt-10 h-96 animate-pulse rounded-3xl bg-[var(--blush)]" /></main>;
  if (notFound) return <main className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8 lg:py-32"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Your account</p><h1 className="mt-3 font-serif text-5xl text-[var(--ink)]">Order not found.</h1><p className="mt-4 text-sm text-[var(--muted)]">This order may not belong to your account or may no longer be available.</p><Link href="/account/orders" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm text-[var(--ivory)]">Back to orders</Link></main>;
  if (error || !order) return <main className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8 lg:py-32"><p className="rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">{error ?? "Unable to load this order."}</p><Link href="/account/orders" className="mt-8 inline-flex min-h-12 items-center rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)]">Back to orders</Link></main>;

  return <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 lg:px-12 lg:py-20"><div className="flex flex-col gap-4 border-b border-[var(--line)] pb-8 sm:flex-row sm:items-end sm:justify-between"><div><Link href="/account/orders" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">← My orders</Link><p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Order {order.orderNumber}</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">Your considered pieces.</h1><p className="mt-4 text-sm text-[var(--muted)]">Placed {formatDate(order.createdAt)}</p></div><div className="flex flex-wrap gap-2"><StatusPill value={order.orderStatus} /><StatusPill value={order.paymentStatus} /></div></div><div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start"><div className="space-y-8"><section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8"><h2 className="font-serif text-3xl text-[var(--ink)]">Items in this order</h2><div className="mt-7 space-y-5">{order.items.map((item) => <div key={`${item.productId}-${item.name}`} className="flex gap-4 border-b border-[var(--line)] pb-5 last:border-0 last:pb-0"><ItemImage url={item.image?.url} name={item.name} /><div className="min-w-0 flex-1"><h3 className="font-serif text-xl text-[var(--ink)]">{item.name}</h3>{item.sku ? <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[var(--muted)]">{item.sku}</p> : null}<div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[var(--muted)]"><span>Quantity {item.quantity}</span><span>{formatPrice(item.pricePaise)} each</span></div></div><p className="text-sm font-medium text-[var(--ink)]">{formatPrice(item.pricePaise * item.quantity)}</p></div>)}</div></section><section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8"><h2 className="font-serif text-3xl text-[var(--ink)]">Delivery address</h2><div className="mt-5 text-sm leading-7 text-[var(--muted)]"><strong className="text-[var(--ink)]">{order.deliveryAddress.fullName}</strong><br />{order.deliveryAddress.phone}<br />{order.deliveryAddress.addressLine1}{order.deliveryAddress.addressLine2 ? <><br />{order.deliveryAddress.addressLine2}</> : null}<br />{order.deliveryAddress.city}, {order.deliveryAddress.state} {order.deliveryAddress.postalCode}<br />{order.deliveryAddress.country}{order.deliveryAddress.deliveryInstructions ? <p className="mt-3 text-xs italic">Delivery note: {order.deliveryAddress.deliveryInstructions}</p> : null}</div></section></div><aside className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8 lg:sticky lg:top-8"><h2 className="font-serif text-3xl text-[var(--ink)]">Order summary</h2><div className="mt-7 space-y-4 text-sm"><div className="flex justify-between gap-4 text-[var(--muted)]"><span>Subtotal</span><span>{formatPrice(order.subtotalPaise)}</span></div><div className="flex justify-between gap-4 text-[var(--muted)]"><span>Shipping</span><span>{order.shippingPaise === 0 ? "Complimentary" : formatPrice(order.shippingPaise)}</span></div>{order.discountPaise > 0 ? <div className="flex justify-between gap-4 text-[var(--muted)]"><span>Discount</span><span>−{formatPrice(order.discountPaise)}</span></div> : null}<div className="flex justify-between border-t border-[var(--line)] pt-5 text-base text-[var(--ink)]"><strong>Total</strong><strong>{formatPrice(order.totalPaise)}</strong></div></div></aside></div></main>;
}
