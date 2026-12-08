import { NextRequest, NextResponse } from "next/server";

import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";
import {
  getAdminOrder,
  updateAdminOrderFulfillment,
} from "@/backend/services/order.service";
import { ApiError } from "@/backend/utils/api-error";
import { adminFulfillmentUpdateSchema } from "@/backend/validations/admin-order.validation";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: NextRequest,
  { params }: RouteContext
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const order = await getAdminOrder(id);
    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }
    console.error("Admin order detail error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to fetch order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    await requireAdmin();
    const validation = adminFulfillmentUpdateSchema.safeParse(
      await request.json()
    );
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid fulfillment update",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { id } = await params;
    const order = await updateAdminOrderFulfillment(
      id,
      validation.data.orderStatus
    );
    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      message: "Fulfillment status updated",
      data: order,
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }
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

    console.error("Admin order update error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to update fulfillment status" },
      { status: 500 }
    );
  }
}
