
import { Types } from "mongoose";
import Category from "@/backend/models/Category"; 

import { connectDB } from "@/backend/config/db";
import Product, { IProduct } from "@/backend/models/Product";
import {
  CreateProductInput,
  UpdateProductInput,
} from "@/backend/validations/product.validation";
import { slugify } from "@/backend/utils/slugify";

export async function createProduct(data: CreateProductInput) {
  await connectDB();

  const baseSlug = slugify(data.name);
  let slug = baseSlug;
  let suffix = 1;

  while (await Product.exists({ slug })) {
    slug = `${baseSlug}-${suffix}`;
    suffix++;
  }

  return Product.create({
    ...data,
    slug,
  });
}

export async function getAllProducts(
  page = 1,
  limit = 12,
  search = "",
  category = ""
) {
  await connectDB();

  const filter = { isActive: true } as Record<string, any>;

  if (search.trim()) {
    filter.name = { $regex: search.trim(), $options: "i" };
  }

  if (category && Types.ObjectId.isValid(category)) {
    filter.category = new Types.ObjectId(category);
  }

  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate({path: "category", model: Category, select: "name slug",})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getProductById(id: string) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return Product.findOne({
    _id: id,
    isActive: true,
  })
    .populate({path: "category", model: Category, select: "name slug",})
    .lean();
}

export async function updateProduct(
  id: string,
  data: UpdateProductInput
) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return Product.findOneAndUpdate(
    { _id: id, isActive: true },
    { $set: data },
    {
      new: true,
      runValidators: true,
    }
  );
}

export async function archiveProduct(id: string) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  return Product.findOneAndUpdate(
    { _id: id, isActive: true },
    { $set: { isActive: false } },
    { new: true }
  );
}
