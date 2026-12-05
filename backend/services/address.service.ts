import { Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import Address from "@/backend/models/Address";
import type { AddressInput } from "@/backend/validations/address.validation";

async function setDefaultForUser(userId: string, addressId: string) {
  await Address.updateMany({ userId, _id: { $ne: addressId } }, { $set: { isDefault: false } });
}

export async function listAddresses(userId: string) {
  await connectDB();
  return Address.find({ userId }).select("-userId").sort({ isDefault: -1, createdAt: -1 }).lean();
}

export async function createAddress(userId: string, data: AddressInput) {
  await connectDB();
  const existing = await Address.exists({ userId });
  const isDefault = data.isDefault || !existing;
  if (isDefault) await Address.updateMany({ userId }, { $set: { isDefault: false } });
  const address = await Address.create({ ...data, userId, isDefault });
  const { userId: _userId, ...safeAddress } = address.toObject();
  void _userId;
  return safeAddress;
}

export async function updateAddress(userId: string, addressId: string, data: AddressInput) {
  await connectDB();
  if (!Types.ObjectId.isValid(addressId)) return null;
  const address = await Address.findOne({ _id: addressId, userId });
  if (!address) return null;
  if (data.isDefault) await setDefaultForUser(userId, addressId);
  Object.assign(address, data);
  const saved = await address.save();
  const { userId: _userId, ...safeAddress } = saved.toObject();
  void _userId;
  return safeAddress;
}

export async function deleteAddress(userId: string, addressId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(addressId)) return null;
  const address = await Address.findOne({ _id: addressId, userId }).lean();
  if (!address) return null;
  await Address.deleteOne({ _id: addressId, userId });
  if (address.isDefault) {
    const replacement = await Address.findOne({ userId }).sort({ createdAt: -1 });
    if (replacement) {
      replacement.isDefault = true;
      await replacement.save();
    }
  }
  return true;
}
