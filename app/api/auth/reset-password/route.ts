import { NextRequest, NextResponse } from "next/server";
import { resetPasswordSchema } from "@/backend/validations/account.validation";
import { resetPassword } from "@/backend/services/account.service";

export async function POST(request: NextRequest) {
  try {
    const validation = resetPasswordSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid or expired reset link" }, { status: 400 });
    const reset = await resetPassword(validation.data.token, validation.data.newPassword);
    if (!reset) return NextResponse.json({ success: false, message: "Invalid or expired reset link" }, { status: 400 });
    return NextResponse.json({ success: true, message: "Password reset successfully" });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    console.error("Password reset error:", error);
    return NextResponse.json({ success: false, message: "Unable to reset password" }, { status: 500 });
  }
}
