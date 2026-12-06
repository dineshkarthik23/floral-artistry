import { NextResponse } from "next/server";

import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";
import { getCustomerOrder } from "@/backend/services/order.service";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const session = await requireCustomer();
    const { id } = await params;
    const order = await getCustomerOrder(session.user.id, id);
    if (!order) return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) return NextResponse.json({ success: false, message: authorizationError.message }, { status: authorizationError.status });
    console.error("Get order error:", error);
    return NextResponse.json({ success: false, message: "Unable to fetch order" }, { status: 500 });
  }
}
