import { z } from "zod";

const textId = z.string().trim().min(1).max(100);

export const paymentOrderSchema = z.object({ orderId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid order ID") }).strict();

export const paymentVerificationSchema = z.object({
  razorpayOrderId: textId,
  razorpayPaymentId: textId,
  razorpaySignature: textId,
}).strict();

export type PaymentVerificationInput = z.infer<typeof paymentVerificationSchema>;
