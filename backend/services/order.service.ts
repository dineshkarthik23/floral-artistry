import mongoose, { Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import Order from "@/backend/models/Order";
import Product from "@/backend/models/Product";
import { createCheckoutQuote } from "@/backend/services/checkout.service";
import { ApiError } from "@/backend/utils/api-error";
import type { QuoteInput } from "@/backend/validations/checkout.validation";

function makeOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `FA-${date}-${suffix}`;
}

export async function createOrder(userId: string, input: QuoteInput, idempotencyKey: string) {
  await connectDB();

  const existingOrder = await Order.findOne({ userId, idempotencyKey }).select("-idempotencyKey -__v").lean();
  if (existingOrder) return { order: existingOrder, reused: true };

  const session = await mongoose.startSession();
  try {
    let createdOrder: Record<string, unknown> | null = null;

    await session.withTransaction(async () => {
      const existingInTransaction = await Order.findOne({ userId, idempotencyKey }).select("-idempotencyKey -__v").session(session).lean();
      if (existingInTransaction) {
        createdOrder = existingInTransaction as unknown as Record<string, unknown>;
        return;
      }

      const quote = await createCheckoutQuote(userId, input, session);
      for (const item of input.items) {
        const updated = await Product.updateOne(
          { _id: new Types.ObjectId(item.productId), isActive: true, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { session }
        );
        if (updated.modifiedCount !== 1) {
          throw new ApiError(409, `Stock changed while ordering product ${item.productId}; please refresh and try again`);
        }
      }

      let orderNumber = makeOrderNumber();
      while (await Order.exists({ orderNumber }).session(session)) orderNumber = makeOrderNumber();

      const orderItems = quote.items.map((item) => ({ productId: new Types.ObjectId(item.productId), name: item.name, sku: item.sku, pricePaise: item.unitPricePaise, quantity: item.quantity, image: item.image }));
      const address = quote.address;
      const [order] = await Order.create([{
        userId: new Types.ObjectId(userId),
        orderNumber,
        idempotencyKey,
        items: orderItems,
        deliveryAddress: { fullName: address.fullName, phone: address.phone, addressLine1: address.addressLine1, addressLine2: address.addressLine2, city: address.city, state: address.state, postalCode: address.postalCode, country: address.country, deliveryInstructions: address.deliveryInstructions },
        subtotalPaise: quote.subtotalPaise,
        shippingPaise: quote.shippingPaise,
        discountPaise: quote.discountPaise,
        totalPaise: quote.totalPaise,
        orderStatus: "pending_payment",
        paymentStatus: "pending",
      }], { session });
      const safeOrder = order.toObject() as unknown as Record<string, unknown>;
      delete safeOrder["idempotencyKey"];
      delete safeOrder["__v"];
      createdOrder = safeOrder;
    });

    if (!createdOrder) throw new ApiError(500, "Unable to create order");
    return { order: createdOrder, reused: false };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      const duplicateOrder = await Order.findOne({ userId, idempotencyKey }).select("-idempotencyKey -__v").lean();
      if (duplicateOrder) return { order: duplicateOrder as unknown as Record<string, unknown>, reused: true };
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listCustomerOrders(userId: string, page: number, limit: number) {
  await connectDB();
  const filter = { userId: new Types.ObjectId(userId) };
  const skip = (page - 1) * limit;
  const [orders, total] = await Promise.all([
    Order.find(filter).select("-idempotencyKey -__v").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return { orders, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
}

export async function getCustomerOrder(userId: string, orderId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(orderId)) return null;
  return Order.findOne({ _id: orderId, userId: new Types.ObjectId(userId) }).select("-idempotencyKey -__v").lean();
}
