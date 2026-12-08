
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
import { updateProductStockSafely } from "@/backend/services/inventory.service";
import { normalizeProductImages } from "@/backend/utils/product-images";

export type ProductSort = "newest" | "price-asc" | "price-desc";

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
  includeInactive = false,
  sortOrder: ProductSort = "newest"
) {
  await connectDB();

  const filter: Record<string, unknown> = includeInactive ? {} : { isActive: true };

  if (!includeInactive) {
    filter.category = { $in: await Category.find({ isActive: true }).distinct("_id") };
  }

  if (search.trim()) {
    filter.name = { $regex: search.trim(), $options: "i" };
  }

  if (category) {
    if (!Types.ObjectId.isValid(category)) {
      if (!includeInactive) filter.category = { $in: [] };
    } else if (!includeInactive) {
      const activeCategory = await Category.exists({
        _id: category,
        isActive: true,
      });
      filter.category = activeCategory
        ? new Types.ObjectId(category)
        : { $in: [] };
    } else {
      filter.category = new Types.ObjectId(category);
    }
  }

  const mongoSort: Record<string, 1 | -1> =
    sortOrder === "price-asc"
      ? { pricePaise: 1 as const }
      : sortOrder === "price-desc"
        ? { pricePaise: -1 as const }
        : { createdAt: -1 as const };

  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate({
        path: "category",
        model: Category,
        select: "name slug",
        match: includeInactive ? undefined : { isActive: true },
      })
      .sort(mongoSort)
      .skip(skip)
      .limit(limit)
      .lean(),

    Product.countDocuments(filter),
  ]);

  return {
    products: products.map((product) => ({
      ...product,
      images: normalizeProductImages(product),
    })),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getFeaturedProducts(limit = 3) {
  await connectDB();

  const activeCategoryIds = await Category.find({ isActive: true }).distinct("_id");

  const products = await Product.find({
    isActive: true,
    isFeatured: true,
    category: { $in: activeCategoryIds },
  })
    .populate({
      path: "category",
      model: Category,
      select: "name slug",
      match: { isActive: true },
    })
    .sort({ createdAt: -1 })
    .limit(Math.min(12, Math.max(1, limit)))
    .lean();

  return products.map((product) => ({
    ...product,
    images: normalizeProductImages(product),
  }));
}

export async function getProductById(id: string) {
  await connectDB();

  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  const product = await Product.findOne({
    _id: id,
    isActive: true,
  })
    .populate({path: "category", model: Category, select: "name slug",})
    .lean();

  return product
    ? { ...product, images: normalizeProductImages(product) }
    : null;
}

export async function getRelatedProducts(
  categoryId: string,
  excludeProductId: string,
  limit = 4
) {
  await connectDB();

  if (
    !Types.ObjectId.isValid(categoryId) ||
    !Types.ObjectId.isValid(excludeProductId)
  ) {
    return [];
  }

  const activeCategory = await Category.exists({
    _id: categoryId,
    isActive: true,
  });

  if (!activeCategory) {
    return [];
  }

  const products = await Product.find({
    _id: { $ne: new Types.ObjectId(excludeProductId) },
    category: new Types.ObjectId(categoryId),
    isActive: true,
  })
    .populate({
      path: "category",
      model: Category,
      select: "name slug",
      match: { isActive: true },
    })
    .sort({ createdAt: -1 })
    .limit(Math.min(8, Math.max(1, limit)))
    .lean();

  return products.map((product) => ({
    ...product,
    images: normalizeProductImages(product),
  }));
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

  if (data.stock !== undefined) {
    return updateProductStockSafely(
      id,
      productFilter,
      data as Record<string, unknown>
    );
  }

  const updatedProduct = await Product.findOneAndUpdate(
    productFilter,
    { $set: data },
    {
      returnDocument: "after",
      runValidators: true,
    }
  ).lean();

  return updatedProduct
    ? { ...updatedProduct, images: normalizeProductImages(updatedProduct) }
    : null;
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
