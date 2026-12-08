import type { OrderPaymentStatus, OrderStatus } from "@/backend/models/Order";
import type { PaymentStatus } from "@/backend/models/Payment";

export const ORDER_STATUS_VALUES = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const satisfies readonly OrderStatus[];

export const PAYMENT_STATUS_VALUES = [
  "created",
  "authorized",
  "captured",
  "failed",
  "refunded",
] as const satisfies readonly PaymentStatus[];

export const ORDER_PAYMENT_STATUS_VALUES = [
  "pending",
  "authorized",
  "paid",
  "failed",
  "refunded",
] as const satisfies readonly OrderPaymentStatus[];

export const FULFILLMENT_STATUS_VALUES = [
  "processing",
  "shipped",
  "delivered",
] as const satisfies readonly OrderStatus[];

export const FULFILLMENT_TRANSITIONS: Partial<
  Record<OrderStatus, readonly OrderStatus[]>
> = {
  paid: ["processing"],
  processing: ["shipped"],
  shipped: ["delivered"],
};
