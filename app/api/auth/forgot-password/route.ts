import { NextRequest, NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/backend/validations/account.validation";
import { requestPasswordReset } from "@/backend/services/account.service";
import { accountUrl } from "@/backend/utils/account-token";
import { sendPasswordResetEmail } from "@/backend/services/email.service";

const genericMessage = "If an active account exists for that email, a reset link will be sent shortly.";

export async function POST(request: NextRequest) {
  try {
    const validation = forgotPasswordSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: genericMessage }, { status: 200 });
    const token = await requestPasswordReset(validation.data.email.toLowerCase());
    if (token) {
      try {
        await sendPasswordResetEmail(validation.data.email.toLowerCase(), accountUrl(`/reset-password?token=${token}`));
      } catch (error) {
        console.error("Password reset delivery error:", error);
      }
    }
    return NextResponse.json({ success: true, message: genericMessage });
  } catch (error) {
    console.error("Password recovery error:", error);
    return NextResponse.json({ success: true, message: genericMessage });
  }
}
