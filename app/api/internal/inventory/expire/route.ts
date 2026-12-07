import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { expirePendingReservations } from "@/backend/services/inventory.service";

function matchesSecret(value: string | null, expected: string) {
  if (!value) return false;
  const actual = Buffer.from(value); const wanted = Buffer.from(expected);
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}

export async function POST(request: NextRequest) {
  const expected = process.env.INVENTORY_EXPIRY_SECRET;
  if (!expected) return NextResponse.json({ success: false, message: "Inventory expiry secret is not configured" }, { status: 503 });
  if (!matchesSecret(request.headers.get("x-inventory-expiry-secret"), expected)) return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ success: true, data: await expirePendingReservations() });
  } catch (error) {
    console.error("Inventory expiry error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ success: false, message: "Unable to expire inventory reservations" }, { status: 503 });
  }
}
