import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/backend/config/db";
import User from "@/backend/models/User";
import { hashAccountToken } from "@/backend/utils/account-token";

export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return NextResponse.json({ success: false, message: "Invalid verification link" }, { status: 400 });
  await connectDB();
  const user = await User.findOne({ emailChangeTokenHash: hashAccountToken(token), emailChangeExpiresAt: { $gt: new Date() }, isActive: true }).select("+emailChangeTokenHash +emailChangeExpiresAt +pendingEmail");
  if (!user || !user.pendingEmail) return NextResponse.json({ success: false, message: "This verification link is invalid or expired" }, { status: 400 });
  const duplicate = await User.findOne({ email: user.pendingEmail, _id: { $ne: user._id } }).select("_id").lean();
  if (duplicate) return NextResponse.json({ success: false, message: "That email address is already in use" }, { status: 409 });
  user.email = user.pendingEmail;
  user.pendingEmail = undefined;
  user.emailChangeTokenHash = undefined;
  user.emailChangeExpiresAt = undefined;
  await user.save();
  return NextResponse.json({ success: true, message: "Email address verified successfully" });
}
