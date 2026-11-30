
import mongoose, { Schema, Model, Types } from "mongoose";

export interface IProductImage {
  url: string;
  publicId: string;
  isPrimary: boolean;
}

export interface IProduct {
  name: string;
  slug: string;
  description: string;

  pricePaise: number;
  compareAtPricePaise?: number;

  category: Types.ObjectId;

  images: IProductImage[];

  stock: number;
  sku?: string;

  isFeatured: boolean;
  isActive: boolean;

  createdAt?: Date;
  updatedAt?: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
      maxlength: 5000,
    },

    pricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Price must be an integer in paise",
      },
    },

    compareAtPricePaise: {
      type: Number,
      min: 0,
      validate: {
        validator: (value: number) =>
          value === undefined || Number.isInteger(value),
        message: "Original price must be an integer in paise",
      },
    },

    category: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    images: {
      type: [
        {
          url: {
            type: String,
            required: true,
          },

          publicId: {
            type: String,
            required: true,
          },

          isPrimary: {
            type: Boolean,
            default: false,
          },
        },
      ],
      default: [],
      validate: {
        validator: (images: IProductImage[]) =>
          images.length <= 8,
        message: "A maximum of 8 images is allowed",
      },
    },

    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Stock must be a whole number",
      },
    },

    sku: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);


ProductSchema.index({ category: 1, isActive: 1 });
ProductSchema.index({ isActive: 1, createdAt: -1 });
ProductSchema.index({ isFeatured: 1, isActive: 1 });

const Product: Model<IProduct> =
  mongoose.models.Product ||
  mongoose.model<IProduct>("Product", ProductSchema);

export default Product;
