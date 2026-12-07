import mongoose, { ClientSession, Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import InventoryReservation from "@/backend/models/InventoryReservation";
import Category from "@/backend/models/Category";
import Order from "@/backend/models/Order";
import Product from "@/backend/models/Product";
import { ApiError } from "@/backend/utils/api-error";

type ReservationItem = { productId: string; quantity: number };

export async function reserveInventory(session: ClientSession, orderId: Types.ObjectId, items: ReservationItem[], expiresAt: Date) {
  const productIds = items.map((item) => new Types.ObjectId(item.productId));
  const products = await Product.find({ _id: { $in: productIds }, isActive: true }).select("_id category").session(session).lean();
  const activeCategoryIds = new Set((await Category.find({ _id: { $in: products.map((product) => product.category) }, isActive: true }).distinct("_id").session(session)).map((id) => id.toString()));
  const productsById = new Map(products.map((product) => [product._id.toString(), product]));
  for (const item of items) {
    const product = productsById.get(item.productId);
    if (!product || !activeCategoryIds.has(product.category.toString())) throw new ApiError(409, `Product category is inactive for ${item.productId}`);
    const updated = await Product.updateOne({ _id: product._id, isActive: true, category: product.category, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity } }, { session });
    if (updated.matchedCount !== 1) throw new ApiError(409, `Insufficient stock for product ${item.productId}`);
  }
  await InventoryReservation.insertMany(items.map((item) => ({ orderId, productId: new Types.ObjectId(item.productId), quantity: item.quantity, status: "reserved", expiresAt })), { session });
}

export async function updateProductStockSafely(id: string, filter: Record<string, unknown>, update: Record<string, unknown>) {
  await connectDB();
  const session = await mongoose.startSession();
  try {
    let product;
    await session.withTransaction(async () => {
      const activeReservation = await InventoryReservation.exists({ productId: new Types.ObjectId(id), status: "reserved" }).session(session);
      if (activeReservation) throw new ApiError(409, "Stock cannot be edited while active reservations exist");
      product = await Product.findOneAndUpdate(filter, { $set: update }, { returnDocument: "after", runValidators: true, session }).lean();
    });
    return product ?? null;
  } finally { await session.endSession(); }
}

export async function commitOrderReservations(session: ClientSession, orderId: Types.ObjectId) {
  const order = await Order.findById(orderId).select("inventoryState").session(session).lean();
  if (!order) throw new ApiError(409, "Order not found while committing inventory");
  if (!order.inventoryState || order.inventoryState === "legacy_deducted" || order.inventoryState === "committed") return;
  if (order.inventoryState === "released") throw new ApiError(409, "Released inventory cannot be committed");
  const result = await InventoryReservation.updateMany({ orderId, status: "reserved" }, { $set: { status: "committed", committedAt: new Date() } }, { session });
  const remaining = await InventoryReservation.countDocuments({ orderId, status: "reserved" }).session(session);
  if (remaining !== 0) throw new ApiError(409, "Inventory reservation could not be committed");
  const updatedOrder = await Order.updateOne({ _id: orderId, inventoryState: "reserved" }, { $set: { inventoryState: "committed" } }, { session });
  if (updatedOrder.matchedCount !== 1 && result.modifiedCount === 0) throw new ApiError(409, "Order inventory state changed concurrently");
}

export async function releaseOrderReservations(session: ClientSession, orderId: Types.ObjectId, reason: string, expired = false) {
  const reservations = await InventoryReservation.find({ orderId, status: "reserved" }).session(session).lean();
  for (const reservation of reservations) {
    const released = await InventoryReservation.updateOne({ _id: reservation._id, status: "reserved" }, { $set: { status: expired ? "expired" : "released", releasedAt: new Date(), releaseReason: reason } }, { session });
    if (released.matchedCount === 1) {
      const restored = await Product.updateOne({ _id: reservation.productId }, { $inc: { stock: reservation.quantity } }, { session });
      if (restored.matchedCount !== 1) throw new ApiError(409, "Product missing while releasing inventory");
    }
  }
  await Order.updateOne({ _id: orderId, inventoryState: "reserved" }, { $set: { inventoryState: "released" } }, { session });
}

export async function expirePendingReservations(limit = 100) {
  await connectDB();
  const candidates = await Order.find({ inventoryState: "reserved", orderStatus: "pending_payment", reservationExpiresAt: { $lte: new Date() } }).select("_id").limit(Math.min(500, Math.max(1, limit))).lean();
  let released = 0;
  let failed = 0;
  for (const candidate of candidates) {
    const session = await mongoose.startSession();
    try {
      const committed = await session.withTransaction(async () => {
        const order = await Order.findOne({ _id: candidate._id, inventoryState: "reserved", orderStatus: "pending_payment", reservationExpiresAt: { $lte: new Date() } }).session(session).lean();
        if (!order) return false;
        await releaseOrderReservations(session, order._id, "reservation_expired", true);
        const updated = await Order.updateOne({ _id: order._id, inventoryState: "released", orderStatus: "pending_payment" }, { $set: { orderStatus: "cancelled", paymentStatus: "failed" } }, { session });
        if (updated.matchedCount !== 1) throw new ApiError(409, "Order changed during reservation expiry");
        return true;
      });
      if (committed) released += 1;
    } catch (error) {
      failed += 1;
      console.error("Inventory reservation expiry failed:", error instanceof Error ? error.message : "Unknown error");
    } finally { await session.endSession(); }
  }
  return { examined: candidates.length, released, failed };
}
