import { redirect } from "next/navigation";

import { OrderList } from "@/components/account/OrderList";
import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";

export const instant = false;

export default async function OrdersPage() {
  try {
    await requireCustomer();
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError?.status === 401) redirect("/login?callbackUrl=%2Faccount%2Forders");
    redirect("/account");
  }

  return <OrderList />;
}
