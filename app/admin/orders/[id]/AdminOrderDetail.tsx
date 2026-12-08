"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { FULFILLMENT_TRANSITIONS } from "@/backend/utils/order-status";
import type { OrderStatus } from "@/backend/models/Order";
import type { PaymentStatus } from "@/backend/models/Payment";
import type { OrderAddress, OrderItem } from "@/types/order";

type AdminCustomer = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
} | null;

type AdminPayment = {
  provider: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  amountPaise: number;
  currency: string;
  paymentStatus: PaymentStatus;
  verifiedAt?: string;
  failureReason?: string;
  createdAt: string;
} | null;

type AdminOrder = {
  _id: string;
  orderNumber: string;
  items: OrderItem[];
  deliveryAddress: OrderAddress;
  subtotalPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
  orderStatus: OrderStatus;
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
  customer: AdminCustomer;
  payment: AdminPayment;
};

type OrderPayload = {
  success: boolean;
  message?: string;
  data?: AdminOrder;
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatPrice(paise: number) {
  return currencyFormatter.format(paise / 100);
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function StatusBadge({ status, kind }: { status: string; kind: "order" | "payment" }) {
  const positive =
    kind === "order"
      ? ["paid", "processing", "shipped", "delivered"].includes(status)
      : ["captured", "authorized"].includes(status);
  const negative = ["cancelled", "refunded", "failed"].includes(status);
  const classes = positive
    ? "bg-[#e4eee4] text-[#3f6944]"
    : negative
      ? "bg-[#f5e4df] text-[#7d4037]"
      : "bg-[var(--blush)] text-[var(--brown)]";
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs capitalize ${classes}`}>
      {formatStatus(status)}
    </span>
  );
}

function AdminItemImage({ item }: { item: OrderItem }) {
  if (!item.image?.url) {
    return (
      <div
        className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[var(--blush)] font-serif text-lg text-[var(--brown)]"
        role="img"
        aria-label={`No image for ${item.name}`}
      >
        FA
      </div>
    );
  }
  return (
    <Image
      src={item.image.url}
      alt={item.name}
      width={80}
      height={80}
      className="h-20 w-20 shrink-0 rounded-xl object-cover"
    />
  );
}

export function AdminOrderDetail({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadOrder() {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const response = await fetch(
          `/api/admin/orders/${encodeURIComponent(orderId)}`,
          { signal: controller.signal }
        );
        const payload = (await response.json()) as OrderPayload;
        if (response.status === 404) {
          if (!controller.signal.aborted) setNotFound(true);
          return;
        }
        if (!response.ok || !payload.success || !payload.data) {
          throw new Error(payload.message ?? "Unable to load order");
        }
        if (!controller.signal.aborted) setOrder(payload.data);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load order"
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOrder();
    return () => controller.abort();
  }, [orderId]);

  async function advanceFulfillment() {
    if (!order || updating) return;
    const nextStatus =
      FULFILLMENT_TRANSITIONS[order.orderStatus]?.[0];
    if (!nextStatus) return;

    setUpdating(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      const payload = (await response.json()) as OrderPayload;
      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to update fulfillment status");
      }
      setOrder((current) =>
        current ? { ...current, orderStatus: nextStatus } : current
      );
      setNotice(`Order moved to ${formatStatus(nextStatus)}.`);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update fulfillment status"
      );
    } finally {
      setUpdating(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading order">
        <div className="h-12 w-2/3 animate-pulse rounded bg-[var(--blush)]" />
        <div className="h-80 animate-pulse rounded-3xl bg-[var(--blush)]" />
      </div>
    );
  }

  if (notFound) {
    return (
      <section className="py-16 text-center">
        <h1 className="font-serif text-3xl text-[var(--ink)]">Order not found.</h1>
        <Link href="/admin/orders" className="mt-6 inline-block text-sm text-[var(--brown)] underline">
          Back to orders
        </Link>
      </section>
    );
  }

  if (error && !order) {
    return (
      <section className="py-12">
        <p className="rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">
          {error}
        </p>
        <Link href="/admin/orders" className="mt-6 inline-block text-sm text-[var(--brown)] underline">
          Back to orders
        </Link>
      </section>
    );
  }

  if (!order) return null;

  const nextStatus = FULFILLMENT_TRANSITIONS[order.orderStatus]?.[0];
  const payment = order.payment;

  return (
    <div>
      <Link href="/admin/orders" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">
        ← All orders
      </Link>
      <div className="mt-6 flex flex-col gap-5 border-b border-[var(--line)] pb-8 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-dark)]">
            Order {order.orderNumber}
          </p>
          <h1 className="mt-2 font-serif text-4xl tracking-[-0.05em] text-[var(--ink)]">
            Order details
          </h1>
          <p className="mt-3 text-sm text-[var(--muted)]">
            Placed {dateFormatter.format(new Date(order.createdAt))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.orderStatus} kind="order" />
          <StatusBadge
            status={payment?.paymentStatus ?? "No payment record"}
            kind="payment"
          />
        </div>
      </div>

      {error ? (
        <p className="mt-6 rounded-xl border border-[#c98e83]/40 bg-[#f5e4df] px-4 py-3 text-sm text-[#7d4037]" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-6 rounded-xl border border-[#9fba9f]/50 bg-[#e4eee4] px-4 py-3 text-sm text-[#3f6944]" role="status">
          {notice}
        </p>
      ) : null}

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7">
            <h2 className="font-serif text-2xl text-[var(--ink)]">Items</h2>
            <div className="mt-5 divide-y divide-[var(--line)]">
              {order.items.map((item) => (
                <article key={`${item.productId}-${item.name}`} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <AdminItemImage item={item} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium text-[var(--ink)]">{item.name}</h3>
                    {item.sku ? <p className="mt-1 text-xs uppercase text-[var(--muted)]">{item.sku}</p> : null}
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      {item.quantity} × {formatPrice(item.pricePaise)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-medium text-[var(--ink)]">
                    {formatPrice(item.quantity * item.pricePaise)}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7">
            <h2 className="font-serif text-2xl text-[var(--ink)]">Customer</h2>
            {order.customer ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-[var(--muted)]">Name</dt><dd className="mt-1 text-[var(--ink)]">{order.customer.name}</dd></div>
                <div><dt className="text-xs text-[var(--muted)]">Email</dt><dd className="mt-1 break-all text-[var(--ink)]">{order.customer.email}</dd></div>
                <div><dt className="text-xs text-[var(--muted)]">Phone</dt><dd className="mt-1 text-[var(--ink)]">{order.customer.phone || "Not provided"}</dd></div>
              </dl>
            ) : (
              <p className="mt-4 text-sm text-[var(--muted)]">Customer account details are unavailable.</p>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7">
            <h2 className="font-serif text-2xl text-[var(--ink)]">Delivery address</h2>
            <address className="mt-4 not-italic text-sm leading-6 text-[var(--muted)]">
              <strong className="text-[var(--ink)]">{order.deliveryAddress.fullName}</strong><br />
              {order.deliveryAddress.phone}<br />
              {order.deliveryAddress.addressLine1}
              {order.deliveryAddress.addressLine2 ? <><br />{order.deliveryAddress.addressLine2}</> : null}<br />
              {order.deliveryAddress.city}, {order.deliveryAddress.state} {order.deliveryAddress.postalCode}<br />
              {order.deliveryAddress.country}
              {order.deliveryAddress.deliveryInstructions ? <p className="mt-3 text-xs italic">Delivery note: {order.deliveryAddress.deliveryInstructions}</p> : null}
            </address>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7">
            <h2 className="font-serif text-2xl text-[var(--ink)]">Payment</h2>
            <p className="mt-4 text-xs text-[var(--muted)]">Gateway payment record status</p>
            <div className="mt-2">
              <StatusBadge status={payment?.paymentStatus ?? "No payment record"} kind="payment" />
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Order payment state</dt><dd className="capitalize text-[var(--ink)]">{formatStatus(order.paymentStatus)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Provider</dt><dd className="capitalize text-[var(--ink)]">{payment?.provider ?? "Unavailable"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Amount</dt><dd className="text-[var(--ink)]">{payment ? formatPrice(payment.amountPaise) : "Unavailable"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Currency</dt><dd className="text-[var(--ink)]">{payment?.currency ?? "Unavailable"}</dd></div>
              {payment?.razorpayOrderId ? <div><dt className="text-xs text-[var(--muted)]">Gateway order ID</dt><dd className="mt-1 break-all text-xs text-[var(--ink)]">{payment.razorpayOrderId}</dd></div> : null}
              {payment?.razorpayPaymentId ? <div><dt className="text-xs text-[var(--muted)]">Gateway payment ID</dt><dd className="mt-1 break-all text-xs text-[var(--ink)]">{payment.razorpayPaymentId}</dd></div> : null}
              {payment?.verifiedAt ? <div><dt className="text-xs text-[var(--muted)]">Verified at</dt><dd className="mt-1 text-xs text-[var(--ink)]">{dateFormatter.format(new Date(payment.verifiedAt))}</dd></div> : null}
              {payment?.failureReason ? <div><dt className="text-xs text-[var(--muted)]">Failure reason</dt><dd className="mt-1 text-xs text-[#7d4037]">{payment.failureReason}</dd></div> : null}
            </dl>
            <p className="mt-5 border-t border-[var(--line)] pt-4 text-xs leading-5 text-[var(--muted)]">
              Payment status is read from the gateway record and cannot be changed here.
            </p>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7">
            <h2 className="font-serif text-2xl text-[var(--ink)]">Order total</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3 text-[var(--muted)]"><dt>Subtotal</dt><dd>{formatPrice(order.subtotalPaise)}</dd></div>
              <div className="flex justify-between gap-3 text-[var(--muted)]"><dt>Shipping</dt><dd>{order.shippingPaise === 0 ? "Complimentary" : formatPrice(order.shippingPaise)}</dd></div>
              {order.discountPaise > 0 ? <div className="flex justify-between gap-3 text-[var(--muted)]"><dt>Discount</dt><dd>−{formatPrice(order.discountPaise)}</dd></div> : null}
              <div className="flex justify-between gap-3 border-t border-[var(--line)] pt-4 text-base font-medium text-[var(--ink)]"><dt>Total</dt><dd>{formatPrice(order.totalPaise)}</dd></div>
            </dl>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7">
            <h2 className="font-serif text-2xl text-[var(--ink)]">Fulfillment</h2>
            {nextStatus ? (
              <>
                <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                  Advance this paid order to <strong className="capitalize text-[var(--ink)]">{formatStatus(nextStatus)}</strong>.
                </p>
                <button
                  type="button"
                  disabled={updating || !payment || payment.paymentStatus !== "captured" || !payment.verifiedAt}
                  onClick={() => void advanceFulfillment()}
                  className="mt-5 min-h-12 w-full rounded-full bg-[var(--ink)] px-5 text-sm font-medium capitalize text-[var(--ivory)] hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {updating ? "Updating…" : `Mark ${formatStatus(nextStatus)}`}
                </button>
                {!payment || payment.paymentStatus !== "captured" || !payment.verifiedAt ? (
                  <p className="mt-3 text-xs leading-5 text-[#7d4037]">
                    Fulfillment requires a verified captured payment.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                This order has no further fulfillment transitions.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
