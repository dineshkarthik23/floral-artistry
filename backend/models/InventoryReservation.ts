import mongoose, { Model, Schema, Types } from "mongoose";

export type InventoryReservationStatus = "reserved" | "committed" | "released" | "expired";

export interface IInventoryReservation {
  orderId: Types.ObjectId;
  productId: Types.ObjectId;
  quantity: number;
  status: InventoryReservationStatus;
  expiresAt: Date;
  committedAt?: Date;
  releasedAt?: Date;
  releaseReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const InventoryReservationSchema = new Schema<IInventoryReservation>({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, immutable: true },
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, immutable: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger, immutable: true },
  status: { type: String, enum: ["reserved", "committed", "released", "expired"], required: true, default: "reserved" },
  expiresAt: { type: Date, required: true, immutable: true },
  committedAt: { type: Date },
  releasedAt: { type: Date },
  releaseReason: { type: String, trim: true, maxlength: 100 },
}, { timestamps: true });

InventoryReservationSchema.index({ orderId: 1, productId: 1 }, { unique: true });
InventoryReservationSchema.index({ status: 1, expiresAt: 1 });
InventoryReservationSchema.index({ orderId: 1, status: 1 });

const InventoryReservation: Model<IInventoryReservation> = mongoose.models.InventoryReservation || mongoose.model<IInventoryReservation>("InventoryReservation", InventoryReservationSchema);
export default InventoryReservation;
