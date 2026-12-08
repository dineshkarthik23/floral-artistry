export interface ProductImageData {
  url: string;
  publicId: string;
  isPrimary: boolean;
}

type ProductRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ProductRecord {
  return typeof value === "object" && value !== null;
}

function normalizeImage(value: unknown): ProductImageData | null {
  const image =
    typeof value === "string"
      ? { url: value }
      : isRecord(value)
        ? value
        : null;
  if (!image || typeof image.url !== "string" || !image.url.trim()) {
    return null;
  }

  const publicId =
    typeof image.publicId === "string" && image.publicId.trim()
      ? image.publicId
      : `legacy:${image.url}`;

  return {
    url: image.url,
    publicId,
    isPrimary: image.isPrimary === true,
  };
}

export function normalizeProductImages(value: unknown): ProductImageData[] {
  if (!isRecord(value)) return [];

  const rawImages = value.images;
  const images = Array.isArray(rawImages)
    ? rawImages.map(normalizeImage).filter((image): image is ProductImageData => image !== null)
    : [];
  const legacyImage = normalizeImage(
    value.image ??
      value.imageUrl ??
      (Array.isArray(rawImages) ? null : rawImages)
  );
  if (images.length === 0 && legacyImage) images.push(legacyImage);

  const primaryIndex = images.findIndex((image) => image.isPrimary);
  return images.map((image, index) => ({
    ...image,
    isPrimary: index === (primaryIndex < 0 ? 0 : primaryIndex),
  }));
}
