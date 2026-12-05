
import { NextRequest, NextResponse } from "next/server";

import {
  createCategory,
  getAllCategories,
} from "@/backend/services/category.service";

import { createCategorySchema } from "@/backend/validations/category.validation";
import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";

    if (includeInactive) {
      await requireAdmin();
    }

    const categories = await getAllCategories(includeInactive);

    return NextResponse.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    console.error("Fetch categories error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();

    const validation = createCategorySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid category data",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const category = await createCategory(validation.data);

    return NextResponse.json(
      {
        success: true,
        message: "Category created successfully",
        data: category,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Create category error:", error);

    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { success: false, message: "Category already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create category" },
      { status: 500 }
    );
  }
}
