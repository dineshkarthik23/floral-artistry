
import { z } from "zod";

const productImageSchema = z.object({
  url: z.string().url(),
  publicId: z.string().min(1),
  isPrimary: z.boolean().default(false),
});

const productBaseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(10).max(5000),
  pricePaise: z.number().int().positive(),
  compareAtPricePaise: z.number().int().positive().optional(),
  category: z.string().regex(/^[a-f\d]{24}$/i),
  images: z.array(productImageSchema).max(8).default([]),
  stock: z.number().int().min(0).default(0),
  sku: z.string().trim().optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const createProductSchema = productBaseSchema.refine(
  (data) =>
    data.compareAtPricePaise === undefined ||
    data.compareAtPricePaise >= data.pricePaise,
  {
    message:
      "Original price must be greater than or equal to selling price",
    path: ["compareAtPricePaise"],
  }
);

export const updateProductSchema = productBaseSchema.partial().superRefine(
  (data, ctx) => {
    if (
      data.pricePaise !== undefined &&
      data.compareAtPricePaise !== undefined &&
      data.compareAtPricePaise < data.pricePaise
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Original price must be greater than or equal to selling price",
        path: ["compareAtPricePaise"],
      });
    }
  }
);

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
