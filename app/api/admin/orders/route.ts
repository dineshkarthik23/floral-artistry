import { NextRequest, NextResponse } from "next/server";

import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";
import { listAdminOrders } from "@/backend/services/order.service";
import { ApiError } from "@/backend/utils/api-error";
import { adminOrderFiltersSchema } from "@/backend/validations/admin-order.validation";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const params = request.nextUrl.searchParams;
    const validation = adminOrderFiltersSchema.safeParse({
      page: params.get("page") ?? undefined,
      limit: params.get("limit") ?? undefined,
      search: params.get("search") ?? undefined,
      orderStatus: params.get("orderStatus") ?? undefined,
      paymentStatus: params.get("paymentStatus") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid order filters",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: await listAdminOrders(validation.data),
    });
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }
    if (error instanceof ApiError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    console.error("Admin order list error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to fetch orders" },
      { status: 500 }
    );
  }
}
