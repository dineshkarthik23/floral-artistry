import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { connectDB } from "@/backend/config/db";
import User from "@/backend/models/User";
import { registrationSchema } from "@/backend/validations/auth.validation";

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = registrationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "Invalid registration data", errors: validation.error.flatten() },
        { status: 400 }
      );
    }

    const email = validation.data.email.toLowerCase();
    await connectDB();

    const existingUser = await User.findOne({
      email: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
    }).select("_id").lean();

    if (existingUser) {
      return NextResponse.json(
        { success: false, message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(validation.data.password, 12);

    await User.create({
      name: validation.data.name,
      email,
      passwordHash,
      role: "customer",
      isActive: true,
    });

    return NextResponse.json(
      { success: true, message: "Account created successfully" },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { success: false, message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    console.error("Customer registration error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create account" },
      { status: 500 }
    );
  }
}
