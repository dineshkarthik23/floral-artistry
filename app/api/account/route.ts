import { NextRequest, NextResponse } from "next/server";
import { getAuthorizationError, requireUser } from "@/backend/middleware/auth.middleware";
import { getSafeAccount } from "@/backend/services/account.service";
import User from "@/backend/models/User";
import { connectDB } from "@/backend/config/db";
import { profileSchema } from "@/backend/validations/account.validation";
import { createAccountToken, accountUrl } from "@/backend/utils/account-token";
import { sendEmailChangeVerification } from "@/backend/services/email.service";

export async function GET() {
  try {
    const session = await requireUser();
    const user = await getSafeAccount(session.user.id);
    if (!user) return NextResponse.json({ success: false, message: "Account not found" }, { status: 404 });
    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    const authError = getAuthorizationError(error);
    return NextResponse.json({ success: false, message: authError?.message ?? "Unable to load account" }, { status: authError?.status ?? 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireUser();
    const validation = profileSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid profile data", errors: validation.error.flatten() }, { status: 400 });

    await connectDB();
    const user = await User.findById(session.user.id).select("email +emailChangeTokenHash +emailChangeExpiresAt");
    if (!user) return NextResponse.json({ success: false, message: "Account not found" }, { status: 404 });

    const email = validation.data.email?.toLowerCase();
    const emailChanged = email && email !== user.email.toLowerCase();
    if (emailChanged) {
      const duplicate = await User.findOne({ email, _id: { $ne: user._id } }).select("_id").lean();
      if (duplicate) return NextResponse.json({ success: false, message: "That email address is already in use" }, { status: 409 });
      const { token, hash } = createAccountToken();
      user.pendingEmail = email;
      user.emailChangeTokenHash = hash;
      user.emailChangeExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      try {
        await sendEmailChangeVerification(email, accountUrl(`/api/account/email/verify?token=${token}`));
      } catch (emailError) {
        console.error("Email verification delivery error:", emailError);
      }
    }

    user.name = validation.data.name;
    user.phone = validation.data.phone || undefined;
    await user.save();
    return NextResponse.json({ success: true, message: emailChanged ? "Profile saved. Check your new email to confirm the address." : "Profile updated successfully" });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    const authError = getAuthorizationError(error);
    return NextResponse.json({ success: false, message: authError?.message ?? "Unable to update profile" }, { status: authError?.status ?? 500 });
  }
}
