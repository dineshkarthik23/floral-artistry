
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

  return Category.find(includeInactive ? {} : { isActive: true })
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean();
}

export async function getCategoryById(id: string) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return Category.findOne({ _id: id, isActive: true }).lean();
}

export async function getCategoryBySlug(slug: string) {
  await connectDB();

  if (!slug.trim()) {
    return null;
  }

  return Category.findOne({
    slug: slug.trim().toLowerCase(),
    isActive: true,
  }).lean();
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
      returnDocument: "after",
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
    { returnDocument: "after" }
  );
}
