import mongoose, { Model, Schema, Types } from "mongoose";

export type PaymentProvider = "razorpay";
export type PaymentStatus = "created" | "authorized" | "captured" | "failed" | "refunded";
export type PaymentCreationStatus = "creating" | "ready" | "failed" | "needs_reconciliation";

export interface IPayment {
  orderId: Types.ObjectId;
  userId: Types.ObjectId;
  provider: PaymentProvider;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  signature?: string;
  amountPaise: number;
  currency: string;
  paymentStatus: PaymentStatus;
  verifiedAt?: Date;
  failureReason?: string;
  providerMetadata?: Record<string, unknown>;
  creationStatus: PaymentCreationStatus;
  creationToken: string;
  creationStartedAt?: Date;
  currentAttemptId?: Types.ObjectId;
  currentAttemptCreatedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const PaymentSchema = new Schema<IPayment>({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, immutable: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  provider: { type: String, enum: ["razorpay"], required: true, immutable: true },
  razorpayOrderId: { type: String, trim: true, unique: true, sparse: true },
  razorpayPaymentId: { type: String, trim: true, unique: true, sparse: true },
  signature: { type: String, trim: true },
  amountPaise: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  currency: { type: String, required: true, uppercase: true, trim: true, minlength: 3, maxlength: 3, immutable: true },
  paymentStatus: { type: String, enum: ["created", "authorized", "captured", "failed", "refunded"], default: "created" },
  verifiedAt: { type: Date },
  failureReason: { type: String, trim: true, maxlength: 500 },
  providerMetadata: { type: Schema.Types.Mixed },
  creationStatus: { type: String, enum: ["creating", "ready", "failed", "needs_reconciliation"], required: true, default: "creating" },
  creationToken: { type: String, required: true, trim: true, maxlength: 100, immutable: true, select: false },
  creationStartedAt: { type: Date, select: false },
  currentAttemptId: { type: Schema.Types.ObjectId, ref: "PaymentAttempt", select: false },
  currentAttemptCreatedAt: { type: Date, select: false },
}, { timestamps: true });

PaymentSchema.index({ orderId: 1 }, { unique: true });
PaymentSchema.index({ userId: 1, createdAt: -1 });

const Payment: Model<IPayment> = mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);
export default Payment;
