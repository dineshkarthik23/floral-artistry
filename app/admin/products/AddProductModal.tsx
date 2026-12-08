"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ManagedProductImage,
  ProductImageManager,
} from "@/app/admin/products/ProductImageManager";

type Category = {
  _id: string;
  name: string;
};

type ProductImage = {
  url: string;
  publicId: string;
  isPrimary: boolean;
};

type CategoriesResponse = {
  success: boolean;
  data?: Category[];
  message?: string;
};

type UploadResponse = {
  success: boolean;
  data?: { url: string; publicId: string };
  message?: string;
};

type ProductResponse = {
  success: boolean;
  message?: string;
};

type AddProductModalProps = {
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
};

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageSize = 5 * 1024 * 1024;
const maxImages = 8;

function parsePositivePaise(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const paise = Math.round(amount * 100);
  return paise > 0 ? paise : null;
}

export function AddProductModal({ onClose, onSaved }: AddProductModalProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [isFeatured, setIsFeatured] = useState(false);
  const [images, setImages] = useState<ManagedProductImage[]>([]);
  const [primaryKey, setPrimaryKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nextImageKey = useRef(0);
  const objectUrls = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      try {
        const response = await fetch("/api/categories");
        const payload = (await response.json()) as CategoriesResponse;
        if (!response.ok || !payload.success || !payload.data) {
          throw new Error(payload.message ?? "Unable to load categories");
        }
        if (!cancelled) setCategories(payload.data);
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load categories"
          );
        }
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    }

    void loadCategories();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(
    () => () => {
      for (const url of objectUrls.current) URL.revokeObjectURL(url);
      objectUrls.current.clear();
    },
    []
  );

  function handleImagesChange(files: FileList | null) {
    if (!files) return;

    const selectedFiles = Array.from(files);
    if (images.length + selectedFiles.length > maxImages) {
      setError(`Select no more than ${maxImages} product images.`);
      return;
    }

    const invalidFile = selectedFiles.find(
      (file) =>
        !allowedImageTypes.includes(file.type) ||
        file.size === 0 ||
        file.size > maxImageSize
    );
    if (invalidFile) {
      setError("Images must be JPEG, PNG or WebP files up to 5 MB each.");
      return;
    }

    setError(null);
    const newImages = selectedFiles.map((file) => ({
      key: `new:${nextImageKey.current++}`,
      src: URL.createObjectURL(file),
      label: file.name,
      file,
    }));
    for (const image of newImages) objectUrls.current.add(image.src);
    setImages((current) => [...current, ...newImages]);
    setPrimaryKey((current) => current || newImages[0]?.key || "");
  }

  async function uploadImages() {
    const uploadedByKey = new Map<string, ProductImage>();

    for (const [index, image] of images.entries()) {
      const file = image.file;
      if (!file) continue;
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "products");

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as UploadResponse;

      if (!response.ok || !payload.success || !payload.data?.url || !payload.data.publicId) {
        throw new Error(payload.message ?? `Unable to upload image ${index + 1}`);
      }

      uploadedByKey.set(image.key, {
        url: payload.data.url,
        publicId: payload.data.publicId,
        isPrimary: false,
      });
    }

    return images.map((image) => {
      const uploaded = uploadedByKey.get(image.key);
      if (!uploaded) {
        throw new Error(`Image ${image.label} was not uploaded`);
      }
      return { ...uploaded, isPrimary: image.key === primaryKey };
    });
  }

  function removeImage(key: string) {
    const removed = images.find((image) => image.key === key);
    if (removed) {
      URL.revokeObjectURL(removed.src);
      objectUrls.current.delete(removed.src);
    }
    const remaining = images.filter((image) => image.key !== key);
    setImages(remaining);
    if (primaryKey === key) setPrimaryKey(remaining[0]?.key ?? "");
  }

  function moveImage(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= images.length) return;
    const reordered = [...images];
    const [image] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, image);
    setImages(reordered);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const pricePaise = parsePositivePaise(price);
    const compareAtPricePaise = compareAtPrice
      ? parsePositivePaise(compareAtPrice)
      : undefined;
    const stockNumber = Number(stock);

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError("Product name must be between 2 and 100 characters.");
      return;
    }
    if (trimmedDescription.length < 10 || trimmedDescription.length > 5000) {
      setError("Description must be between 10 and 5,000 characters.");
      return;
    }
    if (!category) {
      setError("Select an active category.");
      return;
    }
    if (pricePaise === null) {
      setError("Selling price must be greater than zero.");
      return;
    }
    if (compareAtPrice.length > 0 && compareAtPricePaise === null) {
      setError("Compare-at price must be greater than zero.");
      return;
    }
    if (
      compareAtPricePaise !== undefined &&
      compareAtPricePaise !== null &&
      compareAtPricePaise < pricePaise
    ) {
      setError("Compare-at price must be greater than or equal to selling price.");
      return;
    }
    if (!Number.isInteger(stockNumber) || stockNumber < 0) {
      setError("Stock quantity must be a whole number of zero or more.");
      return;
    }
    if (images.length > maxImages) {
      setError(`Select no more than ${maxImages} product images.`);
      return;
    }

    setSaving(true);

    try {
      const images = await uploadImages();
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          description: trimmedDescription,
          category,
          pricePaise,
          ...(compareAtPricePaise !== undefined && compareAtPricePaise !== null
            ? { compareAtPricePaise }
            : {}),
          stock: stockNumber,
          images,
          isFeatured,
        }),
      });
      const payload = (await response.json()) as ProductResponse;

      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to create product");
      }

      await onSaved("Product created successfully.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create product"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[var(--ink)]/40 px-5 py-8 backdrop-blur-sm sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        className="w-full max-w-2xl rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-[0_24px_80px_rgba(45,39,36,0.2)] sm:p-8"
      >
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Store workspace</p>
            <h2 id="product-modal-title" className="mt-2 font-serif text-3xl tracking-[-0.04em] text-[var(--ink)]">Add product</h2>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close product dialog" className="rounded-full px-3 py-2 text-xl text-[var(--muted)] hover:bg-[var(--blush)] disabled:opacity-40">×</button>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="product-name" className="mb-2 block text-sm font-medium text-[var(--ink)]">Product name <span className="text-[var(--gold-dark)]">*</span></label>
              <input id="product-name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Golden Meadow Tray" className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" />
            </div>
            <div>
              <label htmlFor="product-category" className="mb-2 block text-sm font-medium text-[var(--ink)]">Category <span className="text-[var(--gold-dark)]">*</span></label>
              <select id="product-category" required value={category} onChange={(event) => setCategory(event.target.value)} disabled={categoriesLoading} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]">
                <option value="">{categoriesLoading ? "Loading categories…" : "Select a category"}</option>
                {categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="product-description" className="mb-2 block text-sm font-medium text-[var(--ink)]">Description <span className="text-[var(--gold-dark)]">*</span></label>
            <textarea id="product-description" required minLength={10} maxLength={5000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the materials, finish and story of this piece" className="w-full resize-y rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 py-3 text-sm leading-6 text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" />
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="product-price" className="mb-2 block text-sm font-medium text-[var(--ink)]">Selling price (INR) <span className="text-[var(--gold-dark)]">*</span></label>
              <input id="product-price" required type="number" min="0.01" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="2499" className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" />
            </div>
            <div>
              <label htmlFor="product-compare-price" className="mb-2 block text-sm font-medium text-[var(--ink)]">Compare-at price (INR)</label>
              <input id="product-compare-price" type="number" min="0.01" step="0.01" value={compareAtPrice} onChange={(event) => setCompareAtPrice(event.target.value)} placeholder="2999" className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" />
            </div>
            <div>
              <label htmlFor="product-stock" className="mb-2 block text-sm font-medium text-[var(--ink)]">Stock quantity</label>
              <input id="product-stock" required type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" />
            </div>
          </div>

          <div>
            <label htmlFor="product-images" className="mb-2 block text-sm font-medium text-[var(--ink)]">Product images <span className="font-normal text-[var(--muted)]">(optional, up to 8)</span></label>
            <input id="product-images" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={saving || images.length >= maxImages} onChange={(event) => { handleImagesChange(event.target.files); event.currentTarget.value = ""; }} className="block w-full rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)] p-4 text-sm text-[var(--muted)] file:mr-3 file:rounded-full file:border-0 file:bg-[var(--blush)] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[var(--brown)]" />
            <p className="mt-2 text-xs text-[var(--muted)]">JPEG, PNG or WebP, up to 5 MB each. Choose a primary image and drag previews to reorder.</p>
            <ProductImageManager
              images={images}
              primaryKey={primaryKey}
              idPrefix="add-product"
              disabled={saving}
              onRemove={removeImage}
              onMove={moveImage}
              onPrimaryChange={setPrimaryKey}
            />
          </div>

          <label className="flex items-center gap-3 text-sm text-[var(--brown)]"><input type="checkbox" checked={isFeatured} onChange={(event) => setIsFeatured(event.target.checked)} className="h-4 w-4 accent-[var(--brown)]" /> Feature this product</label>

          {error ? <p className="rounded-xl border border-[#c98e83]/40 bg-[#f5e4df] px-4 py-3 text-sm text-[#7d4037]" role="alert">{error}</p> : null}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={saving} className="min-h-12 rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:opacity-40">Cancel</button>
            <button type="submit" disabled={saving || categoriesLoading || categories.length === 0} className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Uploading and saving…" : "Add product"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
