
import { NextRequest, NextResponse } from "next/server";

import {
  createProduct,
  getAllProducts,
} from "@/backend/services/product.service";
import type { ProductSort } from "@/backend/services/product.service";

import { createProductSchema } from "@/backend/validations/product.validation";
import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";
import { ApiError } from "@/backend/utils/api-error";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit")) || 12)
    );

    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const includeInactive = searchParams.get("includeInactive") === "true";
    const requestedSort = searchParams.get("sort");
    const sort: ProductSort =
      requestedSort === "price-asc" || requestedSort === "price-desc"
        ? requestedSort
        : "newest";

    if (includeInactive) {
      await requireAdmin();
    }

    const result = await getAllProducts(
      page,
      limit,
      search,
      category,
      includeInactive,
      sort
    );

    return NextResponse.json({
      success: true,
      data: result.products,
      pagination: result.pagination,
    });
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    console.error("Fetch products error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch products" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();

    const validation = createProductSchema.safeParse(body);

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

    const product = await createProduct(validation.data);

    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully",
        data: product,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Create product error:", error);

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

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { success: false, message: "A product with this SKU already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create product" },
      { status: 500 }
    );
  }
}
