import { NextRequest, NextResponse } from "next/server";

import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";
import { createOrder, listCustomerOrders } from "@/backend/services/order.service";
import { quoteSchema } from "@/backend/validations/checkout.validation";
import { ApiError } from "@/backend/utils/api-error";

export async function POST(request: NextRequest) {
  try {
    const session = await requireCustomer();
    const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
    if (!idempotencyKey || idempotencyKey.length > 100) return NextResponse.json({ success: false, message: "A valid Idempotency-Key header is required" }, { status: 400 });
    const validation = quoteSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid order data", errors: validation.error.flatten() }, { status: 400 });
    const result = await createOrder(session.user.id, validation.data, idempotencyKey);
    return NextResponse.json({ success: true, reused: result.reused, data: result.order }, { status: result.reused ? 200 : 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) return NextResponse.json({ success: false, message: authorizationError.message }, { status: authorizationError.status });
    if (error instanceof ApiError) return NextResponse.json({ success: false, message: error.message, ...(error.details ? { issues: error.details } : {}) }, { status: error.status });
    console.error("Create order error:", error);
    return NextResponse.json({ success: false, message: "Unable to create order. Transaction support is required." }, { status: 503 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireCustomer();
    const searchParams = new URL(request.url).searchParams;
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit")) || 10));
    return NextResponse.json({ success: true, data: await listCustomerOrders(session.user.id, page, limit) });
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) return NextResponse.json({ success: false, message: authorizationError.message }, { status: authorizationError.status });
    console.error("List orders error:", error);
    return NextResponse.json({ success: false, message: "Unable to fetch orders" }, { status: 500 });
  }
}
