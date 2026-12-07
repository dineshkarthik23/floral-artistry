import mongoose, { Model, Schema, Types } from "mongoose";

export type PaymentAttemptStatus = "created" | "authorized" | "captured" | "failed" | "refunded";

export interface IPaymentAttempt {
  paymentId: Types.ObjectId;
  orderId: Types.ObjectId;
  userId: Types.ObjectId;
  razorpayPaymentId: string;
  amountPaise: number;
  currency: string;
  status: PaymentAttemptStatus;
  signature?: string;
  verifiedAt?: Date;
  providerCreatedAt?: Date;
  failureReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const PaymentAttemptSchema = new Schema<IPaymentAttempt>({
  paymentId: { type: Schema.Types.ObjectId, ref: "Payment", required: true, immutable: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, immutable: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  razorpayPaymentId: { type: String, required: true, trim: true, unique: true, immutable: true },
  amountPaise: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  currency: { type: String, required: true, uppercase: true, trim: true, minlength: 3, maxlength: 3, immutable: true },
  status: { type: String, enum: ["created", "authorized", "captured", "failed", "refunded"], default: "created" },
  signature: { type: String, trim: true, select: false },
  verifiedAt: { type: Date },
  providerCreatedAt: { type: Date, immutable: true },
  failureReason: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true });

PaymentAttemptSchema.index({ paymentId: 1, providerCreatedAt: -1 });
PaymentAttemptSchema.index({ orderId: 1, createdAt: -1 });

const PaymentAttempt: Model<IPaymentAttempt> = mongoose.models.PaymentAttempt || mongoose.model<IPaymentAttempt>("PaymentAttempt", PaymentAttemptSchema);
export default PaymentAttempt;
