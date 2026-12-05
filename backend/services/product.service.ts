
import { Types } from "mongoose";
import Category from "@/backend/models/Category"; 

import { connectDB } from "@/backend/config/db";
import Product from "@/backend/models/Product";
import {
  CreateProductInput,
  UpdateProductInput,
} from "@/backend/validations/product.validation";
import { slugify } from "@/backend/utils/slugify";
import { ApiError } from "@/backend/utils/api-error";

export async function createProduct(data: CreateProductInput) {
  await connectDB();

  const categoryExists = await Category.exists({
    _id: data.category,
    isActive: true,
  });

  if (!categoryExists) {
    throw new ApiError(400, "Category not found or inactive");
  }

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
  category = "",
  includeInactive = false
) {
  await connectDB();

  const filter: Record<string, unknown> = includeInactive ? {} : { isActive: true };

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

  const reactivating = data.isActive === true;
  const productFilter = reactivating
    ? { _id: id }
    : { _id: id, isActive: true };

  const existingProduct = await Product.findOne(productFilter)
    .select("pricePaise compareAtPricePaise")
    .lean();

  if (!existingProduct) {
    return null;
  }

  if (data.category) {
    const categoryExists = await Category.exists({
      _id: data.category,
      isActive: true,
    });

    if (!categoryExists) {
      throw new ApiError(400, "Category not found or inactive");
    }
  }

  const nextPricePaise = data.pricePaise ?? existingProduct.pricePaise;
  const nextCompareAtPricePaise =
    data.compareAtPricePaise ?? existingProduct.compareAtPricePaise;

  if (
    nextCompareAtPricePaise !== undefined &&
    nextCompareAtPricePaise < nextPricePaise
  ) {
    throw new ApiError(
      400,
      "Original price must be greater than or equal to selling price"
    );
  }

  return Product.findOneAndUpdate(
    productFilter,
    { $set: data },
    {
      returnDocument: "after",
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
    { returnDocument: "after" }
  );
}
