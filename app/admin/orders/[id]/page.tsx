import { Suspense } from "react";

import { AdminOrderDetail } from "@/app/admin/orders/[id]/AdminOrderDetail";

type AdminOrderPageProps = {
  params: Promise<{ id: string }>;
};

export default function AdminOrderPage({ params }: AdminOrderPageProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" aria-label="Loading order">
          <div className="h-12 w-2/3 animate-pulse rounded bg-[var(--blush)]" />
          <div className="h-80 animate-pulse rounded-3xl bg-[var(--blush)]" />
        </div>
      }
    >
      <OrderDetails params={params} />
    </Suspense>
  );
}

async function OrderDetails({ params }: AdminOrderPageProps) {
  const { id } = await params;
  return <AdminOrderDetail orderId={id} />;
}
