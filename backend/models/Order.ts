import mongoose, { Model, Schema, Types } from "mongoose";

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export type OrderPaymentStatus =
  | "pending"
  | "authorized"
  | "paid"
  | "failed"
  | "refunded";

export type OrderInventoryState = "legacy_deducted" | "reserved" | "committed" | "released";

export interface IOrderItemImage {
  url: string;
  publicId?: string;
}

export interface IOrderItem {
  productId: Types.ObjectId;
  name: string;
  sku?: string;
  pricePaise: number;
  quantity: number;
  image?: IOrderItemImage;
}

export interface IOrderAddressSnapshot {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryInstructions?: string;
}

export interface IOrder {
  userId: Types.ObjectId;
  orderNumber: string;
  idempotencyKey: string;
  paymentCreationToken?: string;
  paymentCreationStartedAt?: Date;
  inventoryState: OrderInventoryState;
  reservationExpiresAt?: Date;
  items: IOrderItem[];
  deliveryAddress: IOrderAddressSnapshot;
  subtotalPaise: number;
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
  orderStatus: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

const OrderItemImageSchema = new Schema<IOrderItemImage>({
  url: { type: String, required: true, trim: true, immutable: true },
  publicId: { type: String, trim: true, immutable: true },
}, { _id: false });

const OrderItemSchema = new Schema<IOrderItem>({
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
  sku: { type: String, trim: true, uppercase: true, maxlength: 100, immutable: true },
  pricePaise: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger, immutable: true },
  image: { type: OrderItemImageSchema, immutable: true },
}, { _id: false });

const OrderAddressSnapshotSchema = new Schema<IOrderAddressSnapshot>({
  fullName: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
  phone: { type: String, required: true, trim: true, maxlength: 30, immutable: true },
  addressLine1: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
  addressLine2: { type: String, trim: true, maxlength: 200, immutable: true },
  city: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
  state: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
  postalCode: { type: String, required: true, trim: true, maxlength: 20, immutable: true },
  country: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
  deliveryInstructions: { type: String, trim: true, maxlength: 500, immutable: true },
}, { _id: false });

const OrderSchema = new Schema<IOrder>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  orderNumber: { type: String, required: true, unique: true, trim: true, immutable: true },
  idempotencyKey: { type: String, required: true, trim: true, maxlength: 100, immutable: true, select: false },
  paymentCreationToken: { type: String, trim: true, maxlength: 100, select: false },
  paymentCreationStartedAt: { type: Date, select: false },
  inventoryState: { type: String, enum: ["legacy_deducted", "reserved", "committed", "released"], required: true },
  reservationExpiresAt: { type: Date },
  items: { type: [OrderItemSchema], required: true, validate: { validator: (items: IOrderItem[]) => items.length > 0, message: "An order must contain at least one item" } },
  deliveryAddress: { type: OrderAddressSnapshotSchema, required: true, immutable: true },
  subtotalPaise: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  shippingPaise: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  discountPaise: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger, immutable: true },
  totalPaise: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  orderStatus: { type: String, enum: ["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"], default: "pending_payment" },
  paymentStatus: { type: String, enum: ["pending", "authorized", "paid", "failed", "refunded"], default: "pending" },
}, { timestamps: true });

OrderSchema.path("totalPaise").validate(function (value: number) {
  return value === this.subtotalPaise + this.shippingPaise - this.discountPaise;
}, "Order total must equal subtotal plus shipping minus discount");

OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, createdAt: -1 });
OrderSchema.index({ inventoryState: 1, orderStatus: 1, reservationExpiresAt: 1 });
OrderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });

OrderSchema.pre("validate", function () {
  if (this.inventoryState === "reserved" && !this.reservationExpiresAt) {
    this.invalidate("reservationExpiresAt", "Reserved orders require a reservation expiry");
  }
});

const Order: Model<IOrder> = mongoose.models.Order || mongoose.model<IOrder>("Order", OrderSchema);
export default Order;
