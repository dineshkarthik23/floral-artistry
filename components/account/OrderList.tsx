"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { CustomerOrder, OrderPagination } from "@/types/order";

const currencyFormatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const dateFormatter = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : dateFormatter.format(date);
}

function statusClass(status: string) {
  if (["paid", "delivered", "processing", "shipped"].includes(status)) return "bg-[#e4eee4] text-[#3f6944]";
  if (["failed", "cancelled", "refunded"].includes(status)) return "bg-[#f5e4df] text-[#7d4037]";
  return "bg-[var(--blush)] text-[var(--brown)]";
}

function StatusPill({ value }: { value: string }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs capitalize ${statusClass(value)}`}>{value.replaceAll("_", " ")}</span>;
}

export function OrderList() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [pagination, setPagination] = useState<OrderPagination>({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrders() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/orders?page=${page}&limit=10`, { signal: controller.signal });
        const payload = (await response.json()) as { success: boolean; message?: string; data?: { orders: CustomerOrder[]; pagination: OrderPagination } };
        if (!response.ok || !payload.success || !payload.data) throw new Error(payload.message ?? "Unable to load your orders");
        if (!controller.signal.aborted) {
          setOrders(payload.data.orders);
          setPagination(payload.data.pagination);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Unable to load your orders");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadOrders();
    return () => controller.abort();
  }, [page]);

  return <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 lg:px-12 lg:py-20"><div className="flex flex-col gap-4 border-b border-[var(--line)] pb-8 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Your account</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">My orders</h1><p className="mt-4 max-w-xl text-sm leading-7 text-[var(--muted)]">A quiet record of the pieces you have chosen.</p></div><Link href="/account" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Back to account</Link></div>{error ? <div className="mt-8 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">{error}</div> : null}{loading ? <div className="mt-10 space-y-4"><div className="h-32 animate-pulse rounded-3xl bg-[var(--blush)]" /><div className="h-32 animate-pulse rounded-3xl bg-[var(--blush)]" /></div> : orders.length === 0 ? <div className="mt-10 rounded-3xl border border-dashed border-[var(--line-strong)] px-6 py-16 text-center"><h2 className="font-serif text-3xl text-[var(--ink)]">No orders yet.</h2><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--muted)]">Your considered pieces will appear here after your first order.</p><Link href="/products" className="mt-7 inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)]">Explore the collection</Link></div> : <><div className="mt-10 space-y-4">{orders.map((order) => { const quantity = order.items.reduce((total, item) => total + item.quantity, 0); const preview = order.items.slice(0, 2).map((item) => item.name).join(", "); const remaining = order.items.length - 2; return <Link key={order._id} href={`/account/orders/${order._id}`} className="block rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 transition-colors hover:border-[var(--gold)] sm:p-7"><div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs uppercase tracking-[0.16em] text-[var(--gold-dark)]">Order {order.orderNumber}</p><h2 className="mt-2 font-serif text-2xl text-[var(--ink)]">{preview}{remaining > 0 ? ` + ${remaining} more` : ""}</h2><p className="mt-2 text-sm text-[var(--muted)]">{formatDate(order.createdAt)} · {quantity} {quantity === 1 ? "item" : "items"}</p></div><p className="text-lg font-medium text-[var(--ink)]">{currencyFormatter.format(order.totalPaise / 100)}</p></div><div className="mt-6 flex flex-wrap gap-2"><StatusPill value={order.orderStatus} /><StatusPill value={order.paymentStatus} /></div></Link>; })}</div>{pagination.totalPages > 1 ? <nav aria-label="Order pages" className="mt-8 flex items-center justify-between border-t border-[var(--line)] pt-6"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:pointer-events-none disabled:opacity-40">Previous</button><span className="text-sm text-[var(--muted)]">Page {pagination.page} of {pagination.totalPages}</span><button type="button" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:pointer-events-none disabled:opacity-40">Next</button></nav> : null}</>}</main>;
}
