"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

import {
  ORDER_STATUS_VALUES,
  PAYMENT_STATUS_VALUES,
} from "@/backend/utils/order-status";
import type { OrderStatus } from "@/backend/models/Order";
import type { PaymentStatus } from "@/backend/models/Payment";

type CustomerSummary = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
} | null;

type PaymentSummary = {
  paymentStatus: PaymentStatus;
} | null;

type OrderSummary = {
  _id: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  totalPaise: number;
  createdAt: string;
  customer: CustomerSummary;
  payment: PaymentSummary;
};

type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

type OrdersPayload = {
  success: boolean;
  message?: string;
  data?: {
    orders: OrderSummary[];
    pagination: Pagination;
  };
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function orderStatusClass(status: string) {
  if (["paid", "processing", "shipped", "delivered"].includes(status)) {
    return "bg-[#e4eee4] text-[#3f6944]";
  }
  if (["cancelled", "refunded"].includes(status)) {
    return "bg-[#f5e4df] text-[#7d4037]";
  }
  return "bg-[var(--blush)] text-[var(--brown)]";
}

function paymentStatusClass(status?: string) {
  if (status === "captured" || status === "authorized") {
    return "bg-[#e4eee4] text-[#3f6944]";
  }
  if (status === "failed" || status === "refunded") {
    return "bg-[#f5e4df] text-[#7d4037]";
  }
  return "bg-[var(--blush)] text-[var(--brown)]";
}

function StatusBadge({ value, kind }: { value: string; kind: "order" | "payment" }) {
  const className =
    kind === "order"
      ? orderStatusClass(value)
      : paymentStatusClass(value === "No payment record" ? undefined : value);
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs capitalize ${className}`}>
      {formatStatus(value)}
    </span>
  );
}

function OrderSummaryCard({ order }: { order: OrderSummary }) {
  const paymentStatus = order.payment?.paymentStatus ?? "No payment record";
  return (
    <article className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--gold-dark)]">
            {order.orderNumber}
          </p>
          <h2 className="mt-2 font-serif text-xl text-[var(--ink)]">
            {order.customer?.name ?? "Customer"}
          </h2>
          <p className="mt-1 break-all text-sm text-[var(--muted)]">
            {order.customer?.email ?? "Customer account unavailable"}
          </p>
        </div>
        <p className="font-medium text-[var(--ink)]">
          {currencyFormatter.format(order.totalPaise / 100)}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <StatusBadge value={order.orderStatus} kind="order" />
        <StatusBadge value={paymentStatus} kind="payment" />
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
        <time className="text-xs text-[var(--muted)]" dateTime={order.createdAt}>
          {dateFormatter.format(new Date(order.createdAt))}
        </time>
        <Link
          href={`/admin/orders/${order._id}`}
          className="inline-flex min-h-10 items-center rounded-full border border-[var(--line-strong)] px-4 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)]"
        >
          View details
        </Link>
      </div>
    </article>
  );
}

export function OrderManagement() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
    });
    if (search) params.set("search", search);
    if (orderStatus) params.set("orderStatus", orderStatus);
    if (paymentStatus) params.set("paymentStatus", paymentStatus);
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    async function loadOrders() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/admin/orders?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json()) as OrdersPayload;
        if (!response.ok || !payload.success || !payload.data) {
          throw new Error(payload.message ?? "Unable to load orders");
        }
        if (!controller.signal.aborted) {
          setOrders(payload.data.orders);
          setPagination(payload.data.pagination);
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load orders"
        );
        setOrders([]);
        setPagination(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOrders();
    return () => controller.abort();
  }, [from, orderStatus, page, paymentStatus, search, to]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setOrderStatus("");
    setPaymentStatus("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  const hasFilters = Boolean(search || orderStatus || paymentStatus || from || to);

  return (
    <div>
      <div className="border-b border-[var(--line)] pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">
          Store workspace
        </p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-4xl tracking-[-0.05em] text-[var(--ink)] sm:text-5xl">
              Orders
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
              Review payments and move paid orders through fulfillment.
            </p>
          </div>
          {pagination ? (
            <p className="text-sm text-[var(--muted)]">
              {pagination.total} {pagination.total === 1 ? "order" : "orders"}
            </p>
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="admin-order-search" className="sr-only">
          Search orders, customer names or emails
        </label>
        <input
          id="admin-order-search"
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search order number, customer or email"
          maxLength={100}
          className="min-h-12 flex-1 rounded-full border border-[var(--line-strong)] bg-[var(--paper)] px-5 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]"
        />
        <button
          type="submit"
          className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)]"
        >
          Search
        </button>
      </form>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium text-[var(--muted)]">
          Order status
          <select
            value={orderStatus}
            onChange={(event) => {
              setOrderStatus(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-sm capitalize text-[var(--ink)]"
          >
            <option value="">All order statuses</option>
            {ORDER_STATUS_VALUES.map((status) => (
              <option key={status} value={status}>{formatStatus(status)}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-[var(--muted)]">
          Payment record status
          <select
            value={paymentStatus}
            onChange={(event) => {
              setPaymentStatus(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-sm capitalize text-[var(--ink)]"
          >
            <option value="">All payment statuses</option>
            {PAYMENT_STATUS_VALUES.map((status) => (
              <option key={status} value={status}>{formatStatus(status)}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-[var(--muted)]">
          From date
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)]"
          />
        </label>
        <label className="text-xs font-medium text-[var(--muted)]">
          To date
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)]"
          />
        </label>
      </div>
      {hasFilters ? (
        <button
          type="button"
          onClick={clearFilters}
          className="mt-3 text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4"
        >
          Clear filters
        </button>
      ) : null}

      {error ? (
        <div
          className="mt-8 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 space-y-3" aria-label="Loading orders">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-2xl bg-[var(--blush)]" />
          ))}
        </div>
      ) : null}

      {!loading && !error && orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[var(--line-strong)] px-6 py-16 text-center">
          <h2 className="font-serif text-2xl text-[var(--ink)]">
            {hasFilters ? "No orders match these filters." : "No orders yet."}
          </h2>
          <p className="mt-3 text-sm text-[var(--muted)]">
            {hasFilters ? "Adjust or clear the filters to see more orders." : "New customer orders will appear here."}
          </p>
        </div>
      ) : null}

      {!loading && orders.length > 0 ? (
        <>
          <div className="mt-8 space-y-3 md:hidden">
            {orders.map((order) => <OrderSummaryCard key={order._id} order={order} />)}
          </div>
          <div className="mt-8 hidden overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--paper)] md:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[var(--line)] bg-[var(--ivory)] text-xs uppercase tracking-[0.14em] text-[var(--muted)]">
                <tr>
                  <th scope="col" className="px-5 py-4 font-medium">Order</th>
                  <th scope="col" className="px-5 py-4 font-medium">Customer</th>
                  <th scope="col" className="px-5 py-4 font-medium">Placed</th>
                  <th scope="col" className="px-5 py-4 font-medium">Total</th>
                  <th scope="col" className="px-5 py-4 font-medium">Order status</th>
                  <th scope="col" className="px-5 py-4 font-medium">Payment</th>
                  <th scope="col" className="px-5 py-4 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {orders.map((order) => (
                  <tr key={order._id} className="hover:bg-[var(--ivory)]">
                    <td className="px-5 py-4 font-medium text-[var(--ink)]">{order.orderNumber}</td>
                    <td className="px-5 py-4">
                      <p className="text-[var(--ink)]">{order.customer?.name ?? "Customer"}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">{order.customer?.email ?? "Unavailable"}</p>
                    </td>
                    <td className="px-5 py-4 text-[var(--muted)]">{dateFormatter.format(new Date(order.createdAt))}</td>
                    <td className="px-5 py-4 font-medium text-[var(--ink)]">{currencyFormatter.format(order.totalPaise / 100)}</td>
                    <td className="px-5 py-4"><StatusBadge value={order.orderStatus} kind="order" /></td>
                    <td className="px-5 py-4">
                      <StatusBadge
                        value={order.payment?.paymentStatus ?? "No payment record"}
                        kind="payment"
                      />
                    </td>
                    <td className="px-5 py-4">
                      <Link href={`/admin/orders/${order._id}`} className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {pagination && pagination.totalPages > 1 ? (
        <nav aria-label="Order pages" className="mt-6 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => current - 1)}
            className="min-h-10 rounded-full border border-[var(--line-strong)] px-5 text-sm text-[var(--brown)] disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-[var(--muted)]">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages || loading}
            onClick={() => setPage((current) => current + 1)}
            className="min-h-10 rounded-full border border-[var(--line-strong)] px-5 text-sm text-[var(--brown)] disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      ) : null}
    </div>
  );
}
