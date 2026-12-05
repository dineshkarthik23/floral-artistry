import { redirect } from "next/navigation";
import { getAuthorizationError, requireUser } from "@/backend/middleware/auth.middleware";
import { AddressManager } from "@/components/account/AddressManager";

export const instant = false;

export default async function AddressesPage() {
  try {
    await requireUser();
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError?.status === 401) redirect("/login?callbackUrl=%2Faccount%2Faddresses");
    redirect("/");
  }
  return <AddressManager />;
}
