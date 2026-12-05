import bcrypt from "bcryptjs";

import { connectDB } from "@/backend/config/db";
import User from "@/backend/models/User";
import { createAccountToken, hashAccountToken } from "@/backend/utils/account-token";

const TOKEN_LIFETIME_MS = 60 * 60 * 1000;

export async function getSafeAccount(userId: string) {
  await connectDB();
  return User.findById(userId).select("_id name email phone role isActive").lean();
}

export async function requestPasswordReset(email: string) {
  await connectDB();
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true }).select("+passwordResetTokenHash +passwordResetExpiresAt");
  if (!user) return null;

  const { token, hash } = createAccountToken();
  user.passwordResetTokenHash = hash;
  user.passwordResetExpiresAt = new Date(Date.now() + TOKEN_LIFETIME_MS);
  await user.save();
  return token;
}

export async function resetPassword(token: string, newPassword: string) {
  await connectDB();
  const user = await User.findOne({ passwordResetTokenHash: hashAccountToken(token), passwordResetExpiresAt: { $gt: new Date() }, isActive: true }).select("+passwordResetTokenHash +passwordResetExpiresAt");
  if (!user) return false;

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();
  return true;
}
