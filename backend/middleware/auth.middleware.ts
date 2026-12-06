import { getServerSession } from "next-auth";

import { authOptions } from "@/backend/config/auth";
import { connectDB } from "@/backend/config/db";
import User from "@/backend/models/User";

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export async function requireUser() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    throw new AuthorizationError("Authentication required", 401);
  }

  await connectDB();

  const user = await User.findById(session.user.id)
    .select("_id isActive")
    .lean();

  if (!user || !user.isActive) {
    throw new AuthorizationError("Authentication required", 401);
  }

  return session;
}

export async function requireCustomer() {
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

  if (user.role !== "customer") {
    throw new AuthorizationError("Customer access required", 403);
  }

  return session;
}

export function getAuthorizationError(error: unknown) {
  if (error instanceof AuthorizationError) {
    return {
      message: error.message,
      status: error.status,
    };
  }

  return null;
}
