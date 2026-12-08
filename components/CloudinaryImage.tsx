"use client";

import Image from "next/image";

import { cloudinaryImageLoader } from "@/lib/cloudinary-image-loader";

type CloudinaryImageProps = {
  src: string;
  alt: string;
  sizes: string;
  className: string;
};

export function CloudinaryImage({
  src,
  alt,
  sizes,
  className,
}: CloudinaryImageProps) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      loader={cloudinaryImageLoader}
    />
  );
}
