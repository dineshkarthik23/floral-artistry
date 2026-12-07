import { redirect } from "next/navigation";

import { OrderDetail } from "@/components/account/OrderDetail";
import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";

export const instant = false;

type PageProps = { params: Promise<{ id: string }> };

export default async function OrderDetailPage({ params }: PageProps) {
  try {
    await requireCustomer();
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError?.status === 401) redirect("/login?callbackUrl=%2Faccount%2Forders");
    redirect("/account");
  }

  const { id } = await params;
  return <OrderDetail orderId={id} />;
}
