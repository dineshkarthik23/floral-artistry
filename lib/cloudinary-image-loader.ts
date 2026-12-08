import type { ImageLoaderProps } from "next/image";

const CLOUDINARY_HOST = "res.cloudinary.com";
const TRANSFORMATION = (width: number) =>
  `f_auto,q_auto,w_${width},c_limit`;
const MANAGED_TRANSFORMATION_TOKEN = /^(?:f_|q_|w_|c_)/;

export function cloudinaryImageLoader({ src, width }: ImageLoaderProps) {
  if (!Number.isSafeInteger(width) || width <= 0) {
    throw new Error("Cloudinary image width must be a positive integer.");
  }

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    throw new Error("Cloudinary image loader requires an absolute Cloudinary URL.");
  }

  const pathSegments = url.pathname.split("/");
  if (
    url.protocol !== "https:" ||
    url.hostname !== CLOUDINARY_HOST ||
    url.username ||
    url.password ||
    url.port ||
    !pathSegments[1] ||
    pathSegments[2] !== "image" ||
    pathSegments[3] !== "upload" ||
    !pathSegments[4]
  ) {
    throw new Error("Cloudinary image loader received an invalid Cloudinary image URL.");
  }

  const firstPathSegment = pathSegments[4];
  const firstSegmentTokens = firstPathSegment.split(",");
  const containsManagedTransformation =
    firstSegmentTokens.length > 1 &&
    firstSegmentTokens.some((token) => MANAGED_TRANSFORMATION_TOKEN.test(token));

  if (containsManagedTransformation) {
    const additionalTransformations = firstSegmentTokens.filter(
      (token) => !MANAGED_TRANSFORMATION_TOKEN.test(token)
    );
    pathSegments[4] = [
      TRANSFORMATION(width),
      ...additionalTransformations,
    ].join(",");
  } else {
    pathSegments.splice(4, 0, TRANSFORMATION(width));
  }

  url.pathname = pathSegments.join("/");
  return url.toString();
}
