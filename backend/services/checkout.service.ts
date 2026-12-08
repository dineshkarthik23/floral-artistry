import { ClientSession, Types } from "mongoose";

import { connectDB } from "@/backend/config/db";
import Address from "@/backend/models/Address";
import Category from "@/backend/models/Category";
import Product from "@/backend/models/Product";
import { ApiError } from "@/backend/utils/api-error";
import { normalizeProductImages } from "@/backend/utils/product-images";
import type { QuoteInput } from "@/backend/validations/checkout.validation";

export async function createCheckoutQuote(userId: string, input: QuoteInput, session?: ClientSession) {
  await connectDB();

  const addressQuery = Address.findOne({ _id: input.addressId, userId })
    .select("-userId -isDefault -__v")
    .lean();
  if (session) addressQuery.session(session);
  const address = await addressQuery;

  if (!address) {
    throw new ApiError(400, "Address not found or does not belong to this account");
  }

  const productIds = input.items.map((item) => new Types.ObjectId(item.productId));
  const productsQuery = Product.find({ _id: { $in: productIds }, isActive: true })
    .select("name sku pricePaise stock images image imageUrl category")
    .lean();
  if (session) productsQuery.session(session);
  const products = await productsQuery;
  const productsById = new Map(products.map((product) => [product._id.toString(), product]));
  const categoryIds = products.map((product) => product.category);
  const activeCategoryQuery = Category.find({ _id: { $in: categoryIds }, isActive: true }).distinct("_id");
  if (session) activeCategoryQuery.session(session);
  const activeCategoryIds = new Set((await activeCategoryQuery).map((id) => id.toString()));
  const issues: Array<{ productId?: string; message: string }> = [];
  const quoteItems = [];

  for (const requestedItem of input.items) {
    const product = productsById.get(requestedItem.productId);
    if (!product) {
      issues.push({ productId: requestedItem.productId, message: "Product is missing, inactive or unavailable" });
      continue;
    }
    if (!activeCategoryIds.has(product.category.toString())) {
      issues.push({ productId: requestedItem.productId, message: "Product category is inactive or unavailable" });
      continue;
    }
    if (requestedItem.quantity > product.stock) {
      issues.push({ productId: requestedItem.productId, message: `Only ${product.stock} units are currently available` });
      continue;
    }

    const images = normalizeProductImages(product);
    const image = images.find((entry) => entry.isPrimary) ?? images[0];
    quoteItems.push({
      productId: product._id.toString(),
      name: product.name,
      sku: product.sku,
      image: image ? { url: image.url, publicId: image.publicId } : undefined,
      quantity: requestedItem.quantity,
      unitPricePaise: product.pricePaise,
      lineTotalPaise: product.pricePaise * requestedItem.quantity,
      availableStock: product.stock,
    });
  }

  if (issues.length > 0) {
    throw new ApiError(400, "Cart contains unavailable items", issues);
  }

  const subtotalPaise = quoteItems.reduce((total, item) => total + item.lineTotalPaise, 0);
  const shippingPaise = 0;
  const discountPaise = 0;

  return {
    items: quoteItems,
    address,
    subtotalPaise,
    shippingPaise,
    discountPaise,
    totalPaise: subtotalPaise + shippingPaise - discountPaise,
  };
}
