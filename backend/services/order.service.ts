import mongoose, { Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import Order from "@/backend/models/Order";
import type { OrderStatus } from "@/backend/models/Order";
import Payment from "@/backend/models/Payment";
import User from "@/backend/models/User";
import { reserveInventory } from "@/backend/services/inventory.service";
import { createCheckoutQuote } from "@/backend/services/checkout.service";
import { ApiError } from "@/backend/utils/api-error";
import { FULFILLMENT_TRANSITIONS } from "@/backend/utils/order-status";
import type { AdminOrderFilters } from "@/backend/validations/admin-order.validation";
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
      let orderNumber = makeOrderNumber();
      while (await Order.exists({ orderNumber }).session(session)) orderNumber = makeOrderNumber();
      const orderId = new Types.ObjectId();
      const reservationExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await reserveInventory(session, orderId, input.items, reservationExpiresAt);

      const orderItems = quote.items.map((item) => ({ productId: new Types.ObjectId(item.productId), name: item.name, sku: item.sku, pricePaise: item.unitPricePaise, quantity: item.quantity, image: item.image }));
      const address = quote.address;
      const [order] = await Order.create([{
        _id: orderId,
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
        inventoryState: "reserved",
        reservationExpiresAt,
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
  const filter = { userId: new Types.ObjectId(userId), paymentStatus: "paid" as const };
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
  return Order.findOne({ _id: orderId, userId: new Types.ObjectId(userId), paymentStatus: "paid" }).select("-idempotencyKey -__v").lean();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getDateRange(filters: AdminOrderFilters) {
  const createdAt: { $gte?: Date; $lt?: Date } = {};
  if (filters.from) createdAt.$gte = new Date(`${filters.from}T00:00:00.000Z`);
  if (filters.to) {
    createdAt.$lt = new Date(`${filters.to}T00:00:00.000Z`);
    createdAt.$lt.setUTCDate(createdAt.$lt.getUTCDate() + 1);
  }
  return Object.keys(createdAt).length > 0 ? createdAt : undefined;
}

type AdminCustomer = {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
};

async function getAdminCustomerIds(search: string) {
  if (!search) return [];
  const regex = new RegExp(escapeRegex(search), "i");
  return User.find({ $or: [{ name: regex }, { email: regex }] }).distinct("_id");
}

export async function listAdminOrders(filters: AdminOrderFilters) {
  await connectDB();

  const ordersQuery = Order.find();
  if (filters.orderStatus) {
    ordersQuery.where("orderStatus").equals(filters.orderStatus);
  }
  const createdAt = getDateRange(filters);
  if (createdAt) {
    const dateQuery = ordersQuery.where("createdAt");
    if (createdAt.$gte) dateQuery.gte(createdAt.$gte.getTime());
    if (createdAt.$lt) dateQuery.lt(createdAt.$lt.getTime());
  }

  if (filters.paymentStatus) {
    const matchingOrderIds = await Payment.find({
      paymentStatus: filters.paymentStatus,
    }).distinct("orderId");
    ordersQuery.where("_id").in(matchingOrderIds);
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), "i");
    const matchingCustomerIds = await getAdminCustomerIds(filters.search);
    ordersQuery.or([
      { orderNumber: regex },
      { userId: { $in: matchingCustomerIds } },
    ]);
  }

  const skip = (filters.page - 1) * filters.limit;
  const filter = ordersQuery.getFilter();
  const [orders, total] = await Promise.all([
    ordersQuery
      .select("-idempotencyKey -paymentCreationToken -paymentCreationStartedAt -__v")
      .populate<{
        userId: AdminCustomer | null;
      }>({ path: "userId", model: User, select: "name email phone" })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),
    Order.countDocuments(filter),
  ]);
  const orderIds = orders.map((order) => order._id);
  const payments = orderIds.length
    ? await Payment.find({ orderId: { $in: orderIds } })
        .select("orderId provider razorpayOrderId razorpayPaymentId amountPaise currency paymentStatus verifiedAt failureReason createdAt")
        .lean()
    : [];
  const paymentsByOrderId = new Map(
    payments.map((payment) => [payment.orderId.toString(), payment])
  );

  return {
    orders: orders.map((order) => {
      const customer = order.userId;
      return {
        ...order,
        userId: customer?._id.toString() ?? String(order.userId),
        customer: customer
          ? {
              _id: customer._id.toString(),
              name: customer.name,
              email: customer.email,
              phone: customer.phone,
            }
          : null,
        payment: paymentsByOrderId.get(order._id.toString()) ?? null,
      };
    }),
    pagination: {
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getAdminOrder(orderId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(orderId)) return null;

  const order = await Order.findById(orderId)
    .select("-idempotencyKey -paymentCreationToken -paymentCreationStartedAt -__v")
    .populate<{ userId: AdminCustomer | null }>({
      path: "userId",
      model: User,
      select: "name email phone",
    })
    .lean();
  if (!order) return null;

  const payment = await Payment.findOne({ orderId: order._id })
    .select("provider razorpayOrderId razorpayPaymentId amountPaise currency paymentStatus verifiedAt failureReason createdAt")
    .lean();
  const customer = order.userId;

  return {
    ...order,
    userId: customer?._id.toString() ?? String(order.userId),
    customer: customer
      ? {
          _id: customer._id.toString(),
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
        }
      : null,
    payment,
  };
}

export async function updateAdminOrderFulfillment(
  orderId: string,
  nextStatus: OrderStatus
) {
  await connectDB();
  if (!Types.ObjectId.isValid(orderId)) return null;

  const order = await Order.findById(orderId)
    .select("_id orderStatus paymentStatus")
    .lean();
  if (!order) return null;

  const allowedTransitions =
    FULFILLMENT_TRANSITIONS[order.orderStatus as OrderStatus] ?? [];
  if (!allowedTransitions.includes(nextStatus)) {
    throw new ApiError(
      409,
      `Order cannot transition from ${order.orderStatus} to ${nextStatus}`
    );
  }
  if (order.paymentStatus !== "paid") {
    throw new ApiError(409, "Only paid orders can enter fulfillment");
  }

  const verifiedPayment = await Payment.exists({
    orderId: order._id,
    paymentStatus: "captured",
    verifiedAt: { $exists: true },
  });
  if (!verifiedPayment) {
    throw new ApiError(409, "A verified captured payment is required for fulfillment");
  }

  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      orderStatus: order.orderStatus,
      paymentStatus: "paid",
    },
    { $set: { orderStatus: nextStatus } },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updatedOrder) {
    throw new ApiError(409, "Order changed before fulfillment status could be updated");
  }
  return updatedOrder;
}
