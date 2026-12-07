import mongoose, { Model, Schema, Types } from "mongoose";

export interface IWebhookEvent {
  eventId: string;
  event: string;
  paymentId?: Types.ObjectId;
  receivedAt?: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>({
  eventId: { type: String, required: true, unique: true, trim: true, immutable: true },
  event: { type: String, required: true, trim: true, immutable: true },
  paymentId: { type: Schema.Types.ObjectId, ref: "Payment", immutable: true },
  receivedAt: { type: Date, default: Date.now, immutable: true },
}, { timestamps: true });

const WebhookEvent: Model<IWebhookEvent> = mongoose.models.WebhookEvent || mongoose.model<IWebhookEvent>("WebhookEvent", WebhookEventSchema);
export default WebhookEvent;
