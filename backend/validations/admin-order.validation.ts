import { z } from "zod";

import {
  FULFILLMENT_STATUS_VALUES,
  ORDER_STATUS_VALUES,
  PAYMENT_STATUS_VALUES,
} from "@/backend/utils/order-status";

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Date must be a valid calendar date");

export const adminOrderFiltersSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(100).default(""),
    orderStatus: z.enum(ORDER_STATUS_VALUES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
    from: dateOnlySchema.optional(),
    to: dateOnlySchema.optional(),
  })
  .strict()
  .refine((filters) => !filters.from || !filters.to || filters.from <= filters.to, {
    message: "Start date must be on or before end date",
    path: ["to"],
  });

export const adminFulfillmentUpdateSchema = z
  .object({
    orderStatus: z.enum(FULFILLMENT_STATUS_VALUES),
  })
  .strict();

export type AdminOrderFilters = z.infer<typeof adminOrderFiltersSchema>;
