"use client";

import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { useEffect, useMemo, useRef, useState } from "react";

import { useCart } from "@/components/cart/CartProvider";

type Address = {
  _id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryInstructions?: string;
  isDefault: boolean;
};

type QuoteItem = {
  productId: string;
  name: string;
  sku?: string;
  image?: { url: string; publicId?: string };
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  availableStock: number;
};

type Quote = {
  items: QuoteItem[];
  address: Omit<Address, "_id" | "isDefault">;
  subtotalPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
};

type ApiPayload<T> = {
  success: boolean;
  message?: string;
  data?: T;
  issues?: Array<{ productId?: string; message: string }>;
};

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayFailure = { error?: { description?: string } };

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  modal: { ondismiss: () => void };
  prefill?: { name?: string; contact?: string };
  theme: { color: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", handler: (response: RazorpayFailure) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatPrice(paise: number) {
  return currencyFormatter.format(paise / 100);
}

async function readApi<T>(response: Response) {
  const payload = (await response.json()) as ApiPayload<T>;
  if (!response.ok || !payload.success) {
    const issues = payload.issues?.map((issue) => issue.message).join(" ");
    throw new Error(issues ? `${payload.message ?? "Request failed"}: ${issues}` : payload.message ?? "Request failed");
  }
  return payload;
}

function ProductImage({ item }: { item: QuoteItem }) {
  const [failed, setFailed] = useState(false);
  if (!item.image?.url || failed) {
    return <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[var(--blush)] font-serif text-xl text-[var(--brown)]" role="img" aria-label={`No image available for ${item.name}`}>FA</div>;
  }
  return <Image src={item.image.url} alt={item.name} width={80} height={80} className="h-20 w-20 shrink-0 rounded-2xl object-cover" onError={() => setFailed(true)} />;
}

function LoadingCheckout() {
  return <main className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24"><div className="h-12 w-64 animate-pulse rounded bg-[var(--blush)]" /><div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]"><div className="h-96 animate-pulse rounded-3xl bg-[var(--blush)]" /><div className="h-80 animate-pulse rounded-3xl bg-[var(--blush)]" /></div></main>;
}

export function CheckoutView() {
  const { items, hydrated, clearCart } = useCart();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteKey, setQuoteKey] = useState("");
  const [placing, setPlacing] = useState(false);
  const [paymentState, setPaymentState] = useState<"idle" | "opening" | "awaiting" | "verifying" | "success" | "failed">("idle");
  const [scriptReady, setScriptReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);
  const cartSignature = useMemo(() => items.map((item) => `${item.productId}:${item.quantity}`).join("|"), [items]);
  const checkoutKey = `${selectedAddressId}:${cartSignature}`;
  const currentQuote = quoteKey === checkoutKey ? quote : null;

  useEffect(() => {
    idempotencyKey.current = null;
  }, [selectedAddressId, cartSignature]);

  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    async function loadAddresses() {
      setLoadingAddresses(true);
      try {
        const payload = await readApi<Address[]>(await fetch("/api/account/addresses", { signal: controller.signal }));
        if (controller.signal.aborted) return;
        const nextAddresses = payload.data ?? [];
        setAddresses(nextAddresses);
        setSelectedAddressId((current) => current && nextAddresses.some((address) => address._id === current) ? current : nextAddresses.find((address) => address.isDefault)?._id ?? nextAddresses[0]?._id ?? "");
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : "Unable to load saved addresses");
      } finally {
        if (!controller.signal.aborted) setLoadingAddresses(false);
      }
    }
    void loadAddresses();
    return () => controller.abort();
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || !selectedAddressId || items.length === 0) {
      return;
    }
    const controller = new AbortController();
    async function loadQuote() {
      setLoadingQuote(true);
      setError(null);
      try {
        const payload = await readApi<Quote>(await fetch("/api/checkout/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: items.map(({ productId, quantity }) => ({ productId, quantity })), addressId: selectedAddressId }),
          signal: controller.signal,
        }));
        if (!controller.signal.aborted) {
          setQuote(payload.data ?? null);
          setQuoteKey(checkoutKey);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setQuote(null);
          setError(requestError instanceof Error ? requestError.message : "Unable to refresh your checkout quote");
        }
      } finally {
        if (!controller.signal.aborted) setLoadingQuote(false);
      }
    }
    void loadQuote();
    return () => controller.abort();
  }, [hydrated, selectedAddressId, cartSignature, checkoutKey, items]);

  async function verifyPayment(response: RazorpayResponse, orderId: string) {
    setPaymentState("verifying");
    setError(null);
    try {
      const payload = await readApi<{ status?: string; orderId: string }>(await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        }),
      }));
      if (payload.data?.orderId !== orderId) throw new Error("Payment verification returned an unexpected order");
      clearCart();
      setSuccessOrderId(orderId);
      setPaymentState("success");
    } catch (requestError) {
      setPaymentState("failed");
      setError(requestError instanceof Error ? requestError.message : "Payment verification could not be completed");
    }
  }

  async function placeOrder() {
    if (!currentQuote || !selectedAddressId || placing || paymentState === "opening" || paymentState === "awaiting" || paymentState === "verifying") return;
    if (!scriptReady || !window.Razorpay) {
      setError("Secure payment checkout is still loading. Please try again in a moment.");
      return;
    }
    setPlacing(true);
    setError(null);
    setPaymentState("opening");
    if (!idempotencyKey.current) idempotencyKey.current = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const requestBody = { items: items.map(({ productId, quantity }) => ({ productId, quantity })), addressId: selectedAddressId };
    try {
      const orderPayload = await readApi<Record<string, unknown>>(await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey.current },
        body: JSON.stringify(requestBody),
      }));
      const order = orderPayload.data;
      const orderId = typeof order?._id === "string" ? order._id : "";
      if (!orderId) throw new Error("The order response did not include an order ID");

      const paymentPayload = await readApi<{ keyId: string; razorpayOrderId: string; amount: number; currency: string }>(await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      }));
      const payment = paymentPayload.data;
      if (!payment) throw new Error("Unable to initialize secure payment");
      const razorpay = new window.Razorpay({
        key: payment.keyId,
        amount: payment.amount,
        currency: payment.currency,
        name: "Floral Artistry",
        description: "Resin art order",
        order_id: payment.razorpayOrderId,
        handler: (checkoutResponse) => { void verifyPayment(checkoutResponse, orderId); },
        modal: { ondismiss: () => { setPlacing(false); setPaymentState("failed"); setError("Payment was not completed. Your order remains pending until payment is verified."); } },
        prefill: { name: currentQuote.address.fullName, contact: currentQuote.address.phone },
        theme: { color: "#6e5045" },
      });
      razorpay.on("payment.failed", (failure) => {
        setPlacing(false);
        setPaymentState("failed");
        setError(failure.error?.description ?? "Payment failed. Please try again.");
      });
      setPlacing(false);
      setPaymentState("awaiting");
      razorpay.open();
    } catch (requestError) {
      setPlacing(false);
      setPaymentState("failed");
      setError(requestError instanceof Error ? requestError.message : "Unable to place your order");
    }
  }

  if (!hydrated) return <LoadingCheckout />;
  if (items.length === 0 && paymentState !== "success") return <main className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8 lg:py-32"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Checkout</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">Your cart is empty.</h1><Link href="/products" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)]">Continue shopping</Link></main>;
  if (paymentState === "success") return <main className="mx-auto max-w-2xl px-5 py-24 text-center sm:px-8 lg:py-32"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Payment confirmed</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">Thank you for your order.</h1><p className="mx-auto mt-5 max-w-md text-sm leading-7 text-[var(--muted)]">Your payment has been verified and your order is now being prepared with care.</p><div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/account/orders" className="inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)]">View my orders</Link><Link href="/products" className="inline-flex min-h-12 items-center rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--ink)]">Continue shopping</Link></div><p className="mt-5 text-xs text-[var(--muted)]">Order reference: {successOrderId}</p></main>;

  return <>
    <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onLoad={() => setScriptReady(true)} onError={() => setError("Secure payment checkout could not load. Please refresh and try again.")} />
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:px-12 lg:py-20">
      <div className="border-b border-[var(--line)] pb-8"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">A considered final step</p><h1 className="mt-3 font-serif text-5xl tracking-[-0.05em] text-[var(--ink)]">Checkout</h1><p className="mt-4 max-w-xl text-sm leading-7 text-[var(--muted)]">Choose where your piece should arrive. Prices and availability are confirmed securely from the current catalogue.</p></div>
      {error ? <div className="mt-8 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">{error}</div> : null}
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-8">
          <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-dark)]">01</p><h2 className="mt-2 font-serif text-3xl text-[var(--ink)]">Delivery address</h2></div><Link href="/account/addresses" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Add an address</Link></div>{loadingAddresses ? <div className="mt-6 h-28 animate-pulse rounded-2xl bg-[var(--blush)]" /> : addresses.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-[var(--line-strong)] p-6 text-sm leading-6 text-[var(--muted)]">You do not have a saved address yet. Add one to continue.</div> : <div className="mt-6 grid gap-3">{addresses.map((address) => <label key={address._id} className={`cursor-pointer rounded-2xl border p-4 transition-colors ${selectedAddressId === address._id ? "border-[var(--gold)] bg-[var(--blush)]/45" : "border-[var(--line)] bg-[var(--ivory)] hover:border-[var(--line-strong)]"}`}><span className="flex items-start gap-3"><input type="radio" name="checkout-address" value={address._id} checked={selectedAddressId === address._id} onChange={() => setSelectedAddressId(address._id)} className="mt-1 accent-[var(--brown)]" /><span className="min-w-0 text-sm leading-6 text-[var(--muted)]"><strong className="text-[var(--ink)]">{address.fullName}</strong>{address.isDefault ? <span className="ml-2 rounded-full bg-[var(--paper)] px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-[var(--brown)]">Default</span> : null}<br />{address.phone}<br />{address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ""}<br />{address.city}, {address.state} {address.postalCode}, {address.country}</span></span></label>)}</div>}</section>
          <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-dark)]">02</p><h2 className="mt-2 font-serif text-3xl text-[var(--ink)]">Your pieces</h2><div className="mt-6 space-y-4">{currentQuote?.items.map((item) => <div key={item.productId} className="flex items-center gap-4 border-b border-[var(--line)] pb-4 last:border-0 last:pb-0"><ProductImage item={item} /><div className="min-w-0 flex-1"><h3 className="font-serif text-lg text-[var(--ink)]">{item.name}</h3><p className="text-sm text-[var(--muted)]">Qty {item.quantity} · {formatPrice(item.unitPricePaise)} each</p></div><p className="text-sm font-medium text-[var(--ink)]">{formatPrice(item.lineTotalPaise)}</p></div>)}{loadingQuote ? <p className="text-sm text-[var(--muted)]">Refreshing availability and prices…</p> : null}</div><Link href="/cart" className="mt-6 inline-block text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-4">Review cart</Link></section>
        </div>
        <aside className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8 lg:sticky lg:top-8"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-dark)]">03</p><h2 className="mt-2 font-serif text-3xl text-[var(--ink)]">Order summary</h2>{currentQuote ? <div className="mt-7 space-y-4 text-sm"><div className="flex justify-between gap-4 text-[var(--muted)]"><span>Subtotal</span><span>{formatPrice(currentQuote.subtotalPaise)}</span></div><div className="flex justify-between gap-4 text-[var(--muted)]"><span>Shipping</span><span>{currentQuote.shippingPaise === 0 ? "Complimentary" : formatPrice(currentQuote.shippingPaise)}</span></div>{currentQuote.discountPaise > 0 ? <div className="flex justify-between gap-4 text-[var(--muted)]"><span>Discount</span><span>−{formatPrice(currentQuote.discountPaise)}</span></div> : null}<div className="flex justify-between border-t border-[var(--line)] pt-5 text-base text-[var(--ink)]"><strong>Total</strong><strong>{formatPrice(currentQuote.totalPaise)}</strong></div></div> : <p className="mt-6 text-sm leading-6 text-[var(--muted)]">Select a delivery address to calculate your secure quote.</p>}<button type="button" onClick={() => void placeOrder()} disabled={!currentQuote || loadingQuote || loadingAddresses || placing || paymentState === "awaiting" || paymentState === "verifying" || !scriptReady} className="mt-8 min-h-13 w-full rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-50">{placing ? "Preparing your order…" : paymentState === "awaiting" ? "Complete payment in the secure window" : paymentState === "verifying" ? "Verifying payment…" : !scriptReady ? "Loading secure checkout…" : "Place order and pay"}</button><p className="mt-4 text-center text-xs leading-5 text-[var(--muted)]">Your order is created and stock is reserved only through the secure server flow. Your cart clears after payment verification.</p></aside>
      </div>
    </main>
  </>;
}
