
import { NextRequest, NextResponse } from "next/server";

import {
  getProductById,
  updateProduct,
  archiveProduct,
} from "@/backend/services/product.service";

import { updateProductSchema } from "@/backend/validations/product.validation";
import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";
import { ApiError } from "@/backend/utils/api-error";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
    const product = await getProductById(id);

    if (!product) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error("Get product error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch product" },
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
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    console.error("Product authorization error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to authorize request" },
      { status: 500 }
    );
  }

  try {
    const { id } = await params;
    const body = await request.json();

    const validation = updateProductSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid product data",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const product = await updateProduct(id, validation.data);

    if (!product) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    console.error("Update product error:", error);

    if (error instanceof ApiError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const product = await archiveProduct(id);

    if (!product) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Product archived successfully",
    });
  } catch (error) {
    console.error("Archive product error:", error);

    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to archive product" },
      { status: 500 }
    );
  }
}
