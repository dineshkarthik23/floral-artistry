
import { NextRequest, NextResponse } from "next/server";

import {
  getCategoryById,
  updateCategory,
  archiveCategory,
} from "@/backend/services/category.service";

import { updateCategorySchema } from "@/backend/validations/category.validation";
import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
    const category = await getCategoryById(id);

    if (!category) {
      return NextResponse.json(
        { success: false, message: "Category not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: category,
    });
  } catch (error) {
    console.error("Get category error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch category" },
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

    console.error("Category authorization error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to authorize request" },
      { status: 500 }
    );
  }

  try {
    const { id } = await params;
    const body = await request.json();

    const validation = updateCategorySchema.safeParse(body);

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

    const category = await updateCategory(id, validation.data);

    if (!category) {
      return NextResponse.json(
        { success: false, message: "Category not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    console.error("Update category error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update category" },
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
    const category = await archiveCategory(id);

    if (!category) {
      return NextResponse.json(
        { success: false, message: "Category not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Category archived successfully",
    });
  } catch (error) {
    console.error("Archive category error:", error);

    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to archive category" },
      { status: 500 }
    );
  }
}
