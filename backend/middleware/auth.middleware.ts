import { getServerSession } from "next-auth";

import { authOptions } from "@/backend/config/auth";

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
