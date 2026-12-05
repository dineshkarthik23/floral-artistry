import { NextRequest, NextResponse } from "next/server";
import { getAuthorizationError, requireUser } from "@/backend/middleware/auth.middleware";
import { addressSchema } from "@/backend/validations/address.validation";
import { createAddress, listAddresses } from "@/backend/services/address.service";

function authResponse(error: unknown) {
  const authError = getAuthorizationError(error);
  return NextResponse.json({ success: false, message: authError?.message ?? "Unable to process address request" }, { status: authError?.status ?? 500 });
}

export async function GET() {
  try {
    const session = await requireUser();
    return NextResponse.json({ success: true, data: await listAddresses(session.user.id) });
  } catch (error) { return authResponse(error); }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser();
    const validation = addressSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid address data", errors: validation.error.flatten() }, { status: 400 });
    const address = await createAddress(session.user.id, validation.data);
    return NextResponse.json({ success: true, message: "Address saved successfully", data: address }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    return authResponse(error);
  }
}
