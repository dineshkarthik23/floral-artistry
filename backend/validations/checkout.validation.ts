import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

const checkoutItemSchema = z.object({
  productId: objectId,
  quantity: z.number().int().min(1).max(99),
}).strict();

export const quoteSchema = z.object({
  items: z.array(checkoutItemSchema).min(1).max(50),
  addressId: objectId,
}).strict().superRefine((data, context) => {
  const productIds = new Set<string>();
  let totalQuantity = 0;

  for (const [index, item] of data.items.entries()) {
    if (productIds.has(item.productId.toLowerCase())) {
      context.addIssue({ code: "custom", path: ["items", index, "productId"], message: "Duplicate product lines are not allowed" });
    }
    productIds.add(item.productId.toLowerCase());
    totalQuantity += item.quantity;
  }

  if (totalQuantity > 200) {
    context.addIssue({ code: "custom", path: ["items"], message: "Cart quantity cannot exceed 200 items" });
  }
});

export type QuoteInput = z.infer<typeof quoteSchema>;
