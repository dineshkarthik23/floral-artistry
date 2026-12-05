import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { getAuthorizationError, requireUser } from "@/backend/middleware/auth.middleware";
import { connectDB } from "@/backend/config/db";
import User from "@/backend/models/User";
import { passwordChangeSchema } from "@/backend/validations/account.validation";

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser();
    const validation = passwordChangeSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid password data" }, { status: 400 });
    await connectDB();
    const user = await User.findById(session.user.id).select("+passwordHash");
    if (!user) return NextResponse.json({ success: false, message: "Account not found" }, { status: 404 });
    if (!(await bcrypt.compare(validation.data.currentPassword, user.passwordHash))) return NextResponse.json({ success: false, message: "Current password is incorrect" }, { status: 400 });
    user.passwordHash = await bcrypt.hash(validation.data.newPassword, 12);
    await user.save();
    return NextResponse.json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    const authError = getAuthorizationError(error);
    return NextResponse.json({ success: false, message: authError?.message ?? "Unable to change password" }, { status: authError?.status ?? 500 });
  }
}
