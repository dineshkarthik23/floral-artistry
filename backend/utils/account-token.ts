import crypto from "node:crypto";

export function createAccountToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, hash: hashAccountToken(token) };
}

export function hashAccountToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function accountUrl(path: string) {
  return new URL(path, process.env.NEXTAUTH_URL ?? "http://localhost:3000").toString();
}
