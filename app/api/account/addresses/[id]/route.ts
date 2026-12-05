import { NextRequest, NextResponse } from "next/server";
import { getAuthorizationError, requireUser } from "@/backend/middleware/auth.middleware";
import { addressSchema } from "@/backend/validations/address.validation";
import { deleteAddress, updateAddress } from "@/backend/services/address.service";

type Context = { params: Promise<{ id: string }> };

function authResponse(error: unknown) {
  const authError = getAuthorizationError(error);
  return NextResponse.json({ success: false, message: authError?.message ?? "Unable to process address request" }, { status: authError?.status ?? 500 });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const validation = addressSchema.safeParse(await request.json());
    if (!validation.success) return NextResponse.json({ success: false, message: "Invalid address data", errors: validation.error.flatten() }, { status: 400 });
    const address = await updateAddress(session.user.id, id, validation.data);
    if (!address) return NextResponse.json({ success: false, message: "Address not found" }, { status: 404 });
    return NextResponse.json({ success: true, message: "Address updated successfully", data: address });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid JSON body" }, { status: 400 });
    return authResponse(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const deleted = await deleteAddress(session.user.id, id);
    if (!deleted) return NextResponse.json({ success: false, message: "Address not found" }, { status: 404 });
    return NextResponse.json({ success: true, message: "Address deleted successfully" });
  } catch (error) { return authResponse(error); }
}
