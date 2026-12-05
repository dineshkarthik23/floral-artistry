
import { NextRequest, NextResponse } from "next/server";
import { uploadImage } from "@/backend/services/upload.service";
import {
  getAuthorizationError,
} from "@/backend/middleware/auth.middleware";
import { requireAdmin } from "@/backend/middleware/admin.middleware";

const MAX_FILE_SIZE = 5 * 1024 * 1024; 

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Image file is required" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Only JPEG, PNG and WebP images are allowed",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Image must be between 1 byte and 5 MB",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const folder = formData.get("folder");
    const allowedFolders = ["products", "categories"];

    const uploadFolder =
      typeof folder === "string" &&
      allowedFolders.includes(folder)
        ? `floral-artistry/${folder}`
        : "floral-artistry";

    const result = await uploadImage(buffer, uploadFolder);

    return NextResponse.json(
      {
        success: true,
        message: "Image uploaded successfully",
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Image upload error:", error);

    const authorizationError = getAuthorizationError(error);
    if (authorizationError) {
      return NextResponse.json(
        { success: false, message: authorizationError.message },
        { status: authorizationError.status }
      );
    }

    return NextResponse.json(
      { success: false, message: "Image upload failed" },
      { status: 500 }
    );
  }
}
