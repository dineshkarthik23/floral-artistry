import { NextRequest, NextResponse } from "next/server";

import { processRazorpayWebhook } from "@/backend/services/payment.service";
import { ApiError } from "@/backend/utils/api-error";

export async function POST(request: NextRequest) {
  try {
    const result = await processRazorpayWebhook(await request.text(), request.headers.get("x-razorpay-signature"), request.headers.get("x-razorpay-event-id"));
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof ApiError) return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "Razorpay webhook secret is not configured") return NextResponse.json({ success: false, message: "Razorpay webhook secret is not configured" }, { status: 503 });
    console.error("Razorpay webhook error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ success: false, message: "Unable to process Razorpay webhook" }, { status: 503 });
  }
}
