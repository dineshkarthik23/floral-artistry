import { NextRequest, NextResponse } from "next/server";

import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";
import { createRazorpayOrder } from "@/backend/services/payment.service";
import { paymentOrderSchema } from "@/backend/validations/payment.validation";
import { ApiError } from "@/backend/utils/api-error";

export async function POST(request: NextRequest) {
  try {
    const session = await requireCustomer();
    const validation = paymentOrderSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid payment order data", errors: validation.error.flatten() }, { status: 400 });
    const data = await createRazorpayOrder(session.user.id, validation.data.orderId);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) return NextResponse.json({ success: false, message: authorizationError.message }, { status: authorizationError.status });
    if (error instanceof ApiError) return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    console.error("Create Razorpay order error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ success: false, message: "Razorpay server configuration is missing or unavailable" }, { status: 503 });
  }
}
