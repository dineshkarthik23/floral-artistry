
import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),

  description: z.string().trim().max(500).optional(),

  image: z.string().url().optional(),

  isActive: z.boolean().default(true),

  sortOrder: z.number().int().min(0).default(0),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CreateCategoryInput = z.infer<
  typeof createCategorySchema
>;

export type UpdateCategoryInput = z.infer<
  typeof updateCategorySchema
>;
