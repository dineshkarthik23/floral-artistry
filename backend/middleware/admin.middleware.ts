import { getServerSession } from "next-auth";

import { authOptions } from "@/backend/config/auth";
import { connectDB } from "@/backend/config/db";
import User from "@/backend/models/User";
import {
  AuthorizationError,
} from "@/backend/middleware/auth.middleware";

export async function requireAdmin() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    throw new AuthorizationError("Authentication required", 401);
  }

  await connectDB();

  const user = await User.findById(session.user.id)
    .select("_id role isActive")
    .lean();

  if (!user || !user.isActive) {
    throw new AuthorizationError("Authentication required", 401);
  }

  if (user.role !== "admin") {
    throw new AuthorizationError("Admin access required", 403);
  }

  return session;
}
