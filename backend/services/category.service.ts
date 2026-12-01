
import { Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import Category from "@/backend/models/Category";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/backend/validations/category.validation";

import { slugify } from "@/backend/utils/slugify";

async function generateUniqueSlug(
  name: string,
  excludeId?: string
): Promise<string> {
  const baseSlug = slugify(name);
  let slug = baseSlug;
  let suffix = 1;

  while (
    await Category.exists({
      slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
  ) {
    slug = `${baseSlug}-${suffix}`;
    suffix++;
  }

  return slug;
}

export async function createCategory(data: CreateCategoryInput) {
  await connectDB();

  const slug = await generateUniqueSlug(data.name);

  return Category.create({
    ...data,
    slug,
  });
}

export async function getAllCategories(includeInactive = false) {
  await connectDB();

  const filter = includeInactive ? {} : { isActive: true };

  return Category.find(filter)
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean();
}

export async function getCategoryById(id: string) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return Category.findById(id).lean();
}

export async function updateCategory(
  id: string,
  data: UpdateCategoryInput
) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  const updateData = { ...data };

  if (data.name) {
    updateData.name = data.name;
    Object.assign(updateData, {
      slug: await generateUniqueSlug(data.name, id),
    });
  }

  return Category.findByIdAndUpdate(
    id,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    }
  );
}

export async function archiveCategory(id: string) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return Category.findByIdAndUpdate(
    id,
    { $set: { isActive: false } },
    { new: true }
  );
}
