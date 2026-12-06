import { NextRequest, NextResponse } from "next/server";

import { getAuthorizationError, requireCustomer } from "@/backend/middleware/auth.middleware";
import { createCheckoutQuote } from "@/backend/services/checkout.service";
import { quoteSchema } from "@/backend/validations/checkout.validation";
import { ApiError } from "@/backend/utils/api-error";

export async function POST(request: NextRequest) {
  try {
    const session = await requireCustomer();
    const validation = quoteSchema.safeParse(await request.json());

    if (!validation.success) {
      return NextResponse.json({ success: false, message: "Invalid checkout quote data", errors: validation.error.flatten() }, { status: 400 });
    }

    const quote = await createCheckoutQuote(session.user.id, validation.data);
    return NextResponse.json({ success: true, data: quote });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    }

    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json({ success: false, message: authorizationError.message }, { status: authorizationError.status });
    }

    if (error instanceof ApiError) {
      return NextResponse.json({ success: false, message: error.message, ...(error.details ? { issues: error.details } : {}) }, { status: error.status });
    }

    console.error("Create checkout quote error:", error);
    return NextResponse.json({ success: false, message: "Unable to create checkout quote" }, { status: 500 });
  }
}
