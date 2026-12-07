import { NextRequest, NextResponse } from "next/server";

import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";
import { verifyRazorpayPayment } from "@/backend/services/payment.service";
import { paymentVerificationSchema } from "@/backend/validations/payment.validation";
import { ApiError } from "@/backend/utils/api-error";

export async function POST(request: NextRequest) {
  try {
    const session = await requireCustomer();
    const validation = paymentVerificationSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid payment verification data", errors: validation.error.flatten() }, { status: 400 });
    const data = await verifyRazorpayPayment(session.user.id, validation.data);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) return NextResponse.json({ success: false, message: authorizationError.message }, { status: authorizationError.status });
    if (error instanceof ApiError) return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    console.error("Verify Razorpay payment error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ success: false, message: "Unable to verify payment" }, { status: 503 });
  }
}
