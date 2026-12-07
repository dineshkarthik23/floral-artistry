import crypto from "node:crypto";
import mongoose, { ClientSession, Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import { getRazorpayClient, getRazorpayWebhookSecret } from "@/backend/config/razorpay";
import Order from "@/backend/models/Order";
import Payment from "@/backend/models/Payment";
import PaymentAttempt, { type PaymentAttemptStatus } from "@/backend/models/PaymentAttempt";
import WebhookEvent from "@/backend/models/WebhookEvent";
import { commitOrderReservations, releaseOrderReservations } from "@/backend/services/inventory.service";
import { ApiError } from "@/backend/utils/api-error";
import type { PaymentVerificationInput } from "@/backend/validations/payment.validation";

const statusRank: Record<PaymentAttemptStatus, number> = { created: 0, failed: 1, authorized: 2, captured: 3, refunded: 4 };

function equalSignature(value: string, expected: string) {
  const actual = Buffer.from(value, "utf8"); const wanted = Buffer.from(expected, "utf8");
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}

function paymentSignature(orderId: string, paymentId: string, secret: string) { return crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex"); }
function isDuplicate(error: unknown) { return typeof error === "object" && error !== null && "code" in error && error.code === 11000; }

async function applyAttemptTransition(session: ClientSession, args: { paymentId: Types.ObjectId; orderId: Types.ObjectId; userId: Types.ObjectId; razorpayPaymentId: string; amountPaise: number; currency: string; nextStatus: PaymentAttemptStatus; signature?: string; providerCreatedAt?: Date; failureReason?: string }) {
  const payment = await Payment.findOne({ _id: args.paymentId, orderId: args.orderId, userId: args.userId }).session(session).lean();
  const order = await Order.findOne({ _id: args.orderId, userId: args.userId }).session(session).lean();
  if (!payment || !order) throw new ApiError(409, "Payment and order consistency check failed");
  if (payment.amountPaise !== args.amountPaise || payment.currency.toUpperCase() !== args.currency.toUpperCase() || order.totalPaise !== payment.amountPaise) throw new ApiError(409, "Payment amount or currency does not match the order");

  let attempt = await PaymentAttempt.findOne({ razorpayPaymentId: args.razorpayPaymentId }).session(session);
  if (attempt && (!attempt.paymentId.equals(args.paymentId) || !attempt.orderId.equals(args.orderId))) throw new ApiError(409, "Payment attempt belongs to another order");
  if (!attempt) {
    attempt = await PaymentAttempt.create([{ paymentId: args.paymentId, orderId: args.orderId, userId: args.userId, razorpayPaymentId: args.razorpayPaymentId, amountPaise: args.amountPaise, currency: args.currency.toUpperCase(), status: "created", providerCreatedAt: args.providerCreatedAt }], { session }).then((created) => created[0]);
  }
  if (!attempt) throw new ApiError(500, "Unable to initialize payment attempt");

  const currentAttemptStatus = attempt.status as PaymentAttemptStatus;
  if (statusRank[args.nextStatus] >= statusRank[currentAttemptStatus] && currentAttemptStatus !== "refunded") {
    const updatedAttempt = await PaymentAttempt.findOneAndUpdate(
      { _id: attempt._id, status: currentAttemptStatus },
      { $set: { status: args.nextStatus, ...(args.signature ? { signature: args.signature } : {}), ...(args.nextStatus === "captured" ? { verifiedAt: new Date() } : {}), ...(args.failureReason ? { failureReason: args.failureReason } : {}) } },
      { returnDocument: "after", session }
    );
    if (!updatedAttempt && currentAttemptStatus !== args.nextStatus) throw new ApiError(409, "Payment attempt changed concurrently");
    attempt = updatedAttempt ?? attempt;
  }

  const attemptDate = attempt.providerCreatedAt?.getTime() ?? attempt.createdAt?.getTime() ?? 0;
  const currentDate = payment.currentAttemptCreatedAt?.getTime() ?? 0;
  const isCurrentAttempt = !payment.currentAttemptId || attempt._id.equals(payment.currentAttemptId) || attemptDate >= currentDate;
  if (!isCurrentAttempt) return { status: payment.paymentStatus, orderStatus: order.orderStatus, staleAttempt: true };
  if (statusRank[attempt.status as PaymentAttemptStatus] > statusRank[args.nextStatus]) return { status: payment.paymentStatus, orderStatus: order.orderStatus, staleAttempt: true };

  const aggregateStatus = args.nextStatus === "captured" ? "captured" : args.nextStatus === "authorized" ? "authorized" : args.nextStatus === "failed" ? "failed" : "created";
  const currentAggregate = payment.paymentStatus;
  if (currentAggregate === "captured" || currentAggregate === "refunded") {
    if (aggregateStatus !== currentAggregate) {
      if (aggregateStatus !== "captured") return { status: currentAggregate, orderStatus: order.orderStatus, staleAttempt: true };
      if (currentAggregate === "refunded") throw new ApiError(409, "Refunded payment cannot be captured");
    }
  }

  const paymentUpdated = await Payment.findOneAndUpdate(
    { _id: payment._id, paymentStatus: currentAggregate },
    { $set: { paymentStatus: aggregateStatus, razorpayPaymentId: args.razorpayPaymentId, currentAttemptId: attempt._id, currentAttemptCreatedAt: attempt.providerCreatedAt ?? attempt.createdAt, ...(args.signature ? { signature: args.signature } : {}), ...(aggregateStatus === "captured" ? { verifiedAt: new Date() } : {}) } },
    { returnDocument: "after", session }
  );
  if (!paymentUpdated && currentAggregate !== aggregateStatus) throw new ApiError(409, "Payment changed concurrently");

  if (aggregateStatus === "captured") {
    if (order.orderStatus === "paid" && order.paymentStatus === "paid") {
      await commitOrderReservations(session, order._id);
      return { status: "paid", orderStatus: "paid", staleAttempt: false };
    }
    if (order.orderStatus === "cancelled" || order.inventoryState === "released") {
      const reconciledOrder = await Order.updateOne({ _id: order._id, userId: args.userId, orderStatus: "cancelled", paymentStatus: { $in: ["pending", "authorized", "failed"] } }, { $set: { paymentStatus: "paid" } }, { session });
      if (reconciledOrder.matchedCount !== 1 && order.paymentStatus !== "paid") throw new ApiError(409, "Captured payment requires order reconciliation");
      return { status: "captured_requires_reconciliation", orderStatus: "cancelled", staleAttempt: false };
    }
    if (order.orderStatus !== "pending_payment" || !["pending", "authorized", "failed"].includes(order.paymentStatus)) throw new ApiError(409, "Order is not eligible to become paid");
    const updatedOrder = await Order.updateOne({ _id: order._id, userId: args.userId, orderStatus: "pending_payment", paymentStatus: { $in: ["pending", "authorized", "failed"] } }, { $set: { orderStatus: "paid", paymentStatus: "paid" } }, { session });
    if (updatedOrder.matchedCount !== 1) throw new ApiError(409, "Order changed before payment could be finalized");
    await commitOrderReservations(session, order._id);
    return { status: "paid", orderStatus: "paid", staleAttempt: false };
  }
  if (aggregateStatus === "authorized") {
    if (order.orderStatus === "paid" && order.paymentStatus === "paid") return { status: "paid", orderStatus: "paid", staleAttempt: true };
    if (order.orderStatus !== "pending_payment") throw new ApiError(409, "Order is not eligible for authorization");
    const updatedOrder = await Order.updateOne({ _id: order._id, userId: args.userId, orderStatus: "pending_payment", paymentStatus: { $in: ["pending", "failed", "authorized"] } }, { $set: { paymentStatus: "authorized" } }, { session });
    if (updatedOrder.matchedCount !== 1 && order.paymentStatus !== "authorized") throw new ApiError(409, "Order changed before authorization could be recorded");
    return { status: "authorized", orderStatus: "pending_payment", staleAttempt: false };
  }
  if (order.orderStatus === "paid" || order.paymentStatus === "paid" || order.paymentStatus === "refunded") return { status: order.paymentStatus, orderStatus: order.orderStatus, staleAttempt: true };
  if (order.orderStatus !== "pending_payment") throw new ApiError(409, "Order is not eligible for failed payment state");
  const updatedOrder = await Order.updateOne({ _id: order._id, userId: args.userId, orderStatus: "pending_payment", paymentStatus: { $nin: ["paid", "refunded"] } }, { $set: { orderStatus: "cancelled", paymentStatus: "failed" } }, { session });
  if (updatedOrder.matchedCount !== 1 && order.paymentStatus !== "failed") throw new ApiError(409, "Order changed before failed payment could be recorded");
  await releaseOrderReservations(session, order._id, "payment_failed");
  return { status: "failed", orderStatus: "cancelled", staleAttempt: false };
}

export async function createRazorpayOrder(userId: string, orderId: string) {
  await connectDB();
  const { keyId, client } = getRazorpayClient();
  if (!Types.ObjectId.isValid(orderId)) throw new ApiError(400, "Invalid order ID");
  const order = await Order.findOne({ _id: orderId, userId }).select("_id orderNumber totalPaise orderStatus paymentStatus").lean();
  if (!order) throw new ApiError(404, "Order not found");
  if (order.orderStatus !== "pending_payment" || order.paymentStatus === "paid") throw new ApiError(409, "Order is not available for payment");

  const existing = await Payment.findOne({ orderId: order._id }).select("razorpayOrderId amountPaise currency paymentStatus creationStatus").lean();
  if (existing) {
    if (existing.creationStatus !== "ready" || !existing.razorpayOrderId) throw new ApiError(409, "Payment order requires reconciliation before retrying");
    if (existing.paymentStatus === "captured") throw new ApiError(409, "Order has already been paid");
    return { keyId, razorpayOrderId: existing.razorpayOrderId, amount: existing.amountPaise, currency: existing.currency };
  }

  const token = crypto.randomUUID();
  let payment;
  try {
    payment = await Payment.create({ orderId: order._id, userId: new Types.ObjectId(userId), provider: "razorpay", amountPaise: order.totalPaise, currency: "INR", paymentStatus: "created", creationStatus: "creating", creationToken: token, creationStartedAt: new Date() });
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Payment order creation is already in progress or requires reconciliation");
    throw error;
  }

  try {
    const razorpayOrder = await client.orders.create({ amount: order.totalPaise, currency: "INR", receipt: order._id.toString(), notes: { orderNumber: order.orderNumber } });
    const updated = await Payment.findOneAndUpdate({ _id: payment._id, creationStatus: "creating", creationToken: token }, { $set: { razorpayOrderId: razorpayOrder.id, creationStatus: "ready" }, $unset: { creationToken: 1, creationStartedAt: 1 } }, { returnDocument: "after" }).lean();
    if (!updated?.razorpayOrderId) throw new ApiError(503, "Payment order requires reconciliation");
    return { keyId, razorpayOrderId: updated.razorpayOrderId, amount: updated.amountPaise, currency: updated.currency };
  } catch (error) {
    await Payment.updateOne({ _id: payment._id, creationStatus: "creating", creationToken: token }, { $set: { creationStatus: "needs_reconciliation" }, $unset: { creationToken: 1, creationStartedAt: 1 } });
    throw error;
  }
}

export async function verifyRazorpayPayment(userId: string, input: PaymentVerificationInput) {
  await connectDB();
  const { client } = getRazorpayClient();
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new Error("Razorpay server configuration is missing");
  const payment = await Payment.findOne({ razorpayOrderId: input.razorpayOrderId, userId }).select("_id orderId userId razorpayOrderId amountPaise currency paymentStatus creationStatus").lean();
  if (!payment) throw new ApiError(404, "Payment order not found");
  const order = await Order.findOne({ _id: payment.orderId, userId }).select("_id totalPaise paymentStatus orderStatus").lean();
  if (!order || order._id.toString() !== payment.orderId.toString() || order.totalPaise !== payment.amountPaise) throw new ApiError(409, "Payment and order consistency check failed");
  if (!equalSignature(input.razorpaySignature, paymentSignature(input.razorpayOrderId, input.razorpayPaymentId, secret))) throw new ApiError(400, "Invalid payment signature");
  const remote = await client.payments.fetch(input.razorpayPaymentId);
  if (remote.order_id !== input.razorpayOrderId || remote.amount !== payment.amountPaise || String(remote.currency).toUpperCase() !== payment.currency.toUpperCase()) throw new ApiError(400, "Payment details do not match the order");
  if (remote.status !== "captured" && remote.status !== "authorized") throw new ApiError(400, "Payment has not been captured or authorized");
  const session = await mongoose.startSession();
  try {
    let result: { status?: string } | undefined;
    await session.withTransaction(async () => { result = await applyAttemptTransition(session, { paymentId: payment._id, orderId: payment.orderId, userId: new Types.ObjectId(userId), razorpayPaymentId: input.razorpayPaymentId, amountPaise: payment.amountPaise, currency: payment.currency, nextStatus: remote.status === "captured" ? "captured" : "authorized", signature: input.razorpaySignature, providerCreatedAt: typeof remote.created_at === "number" ? new Date(remote.created_at * 1000) : undefined }); });
    return { status: result?.status, orderId: order._id.toString() };
  } finally { await session.endSession(); }
}

export async function processRazorpayWebhook(rawBody: string, signature: string | null, eventId: string | null) {
  const secret = getRazorpayWebhookSecret();
  if (!signature || !eventId) throw new ApiError(400, "Webhook signature and event ID are required");
  if (!equalSignature(signature, crypto.createHmac("sha256", secret).update(rawBody).digest("hex"))) throw new ApiError(400, "Invalid webhook signature");
  let payload: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string; created_at?: number; error_description?: string } } } };
  try { payload = JSON.parse(rawBody) as typeof payload; } catch { throw new ApiError(400, "Invalid webhook body"); }
  const event = payload.event;
  if (event !== "payment.captured" && event !== "payment.authorized" && event !== "payment.failed") return { ignored: true };
  const entity = payload.payload?.payment?.entity;
  if (!entity?.id || !entity.order_id || typeof entity.amount !== "number" || !entity.currency) throw new ApiError(400, "Incomplete payment webhook");
  await connectDB();
  const payment = await Payment.findOne({ razorpayOrderId: entity.order_id }).select("_id orderId userId amountPaise currency creationStatus").lean();
  if (!payment) return { ignored: true };
  const order = await Order.findOne({ _id: payment.orderId, userId: payment.userId }).select("_id userId totalPaise orderStatus paymentStatus").lean();
  if (!order || order._id.toString() !== payment.orderId.toString() || order.totalPaise !== payment.amountPaise || entity.amount !== order.totalPaise || entity.currency.toUpperCase() !== payment.currency.toUpperCase()) throw new ApiError(409, "Webhook payment and order consistency check failed");
  const session = await mongoose.startSession();
  try {
    let result: { status?: string; orderStatus?: string; staleAttempt?: boolean; duplicate?: boolean } | undefined;
    await session.withTransaction(async () => {
      try { await WebhookEvent.create([{ eventId, event }], { session }); } catch (error) { if (isDuplicate(error)) { result = { duplicate: true }; return; } throw error; }
      const nextStatus: PaymentAttemptStatus = event === "payment.captured" ? "captured" : event === "payment.authorized" ? "authorized" : "failed";
      result = await applyAttemptTransition(session, { paymentId: payment._id, orderId: payment.orderId, userId: payment.userId, razorpayPaymentId: entity.id!, amountPaise: entity.amount!, currency: entity.currency!, nextStatus, providerCreatedAt: typeof entity.created_at === "number" ? new Date(entity.created_at * 1000) : undefined, failureReason: entity.error_description?.slice(0, 500) });
      await WebhookEvent.updateOne({ eventId }, { $set: { paymentId: payment._id } }, { session });
    });
    return result ?? { ignored: true };
  } finally { await session.endSession(); }
}
