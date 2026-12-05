"use client";

import { FormEvent, useEffect, useState } from "react";

type ProductImage = {
  url: string;
  publicId: string;
  isPrimary: boolean;
};

type ProductForEdit = {
  _id: string;
  name: string;
  description: string;
  category: { _id: string; name: string } | null;
  images: ProductImage[];
  pricePaise: number;
  compareAtPricePaise?: number;
  stock: number;
  isFeatured: boolean;
};

type Category = { _id: string; name: string };
type ApiResponse = { success: boolean; message?: string; data?: Category[] };
type UploadResponse = { success: boolean; message?: string; data?: { url: string; publicId: string } };

type EditProductModalProps = {
  product: ProductForEdit;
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

export function EditProductModal({ product, onClose, onSaved }: EditProductModalProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description);
  const [category, setCategory] = useState(product.category?._id ?? "");
  const [price, setPrice] = useState((product.pricePaise / 100).toFixed(2));
  const [compareAtPrice, setCompareAtPrice] = useState(
    product.compareAtPricePaise === undefined ? "" : (product.compareAtPricePaise / 100).toFixed(2)
  );
  const [stock, setStock] = useState(String(product.stock));
  const [isFeatured, setIsFeatured] = useState(product.isFeatured);
  const [retainedImages, setRetainedImages] = useState<ProductImage[]>(product.images);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [primaryKey, setPrimaryKey] = useState(
    product.images.find((image) => image.isPrimary)?.publicId ?? product.images[0]?.publicId ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadCategories() {
      try {
        const response = await fetch("/api/categories");
        const payload = (await response.json()) as ApiResponse;
        if (!response.ok || !payload.success || !payload.data) throw new Error(payload.message ?? "Unable to load categories");
        if (!cancelled) setCategories(payload.data);
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Unable to load categories");
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    }
    void loadCategories();
    return () => { cancelled = true; };
  }, []);

  function handleNewFiles(files: FileList | null) {
    if (!files) return;
    const selected = Array.from(files);
    if (retainedImages.length + newFiles.length + selected.length > maxImages) {
      setError(`A product can have no more than ${maxImages} images.`);
      return;
    }
    if (selected.some((file) => !allowedImageTypes.includes(file.type) || file.size === 0 || file.size > maxImageSize)) {
      setError("Images must be JPEG, PNG or WebP files up to 5 MB each.");
      return;
    }
    setError(null);
    setNewFiles((current) => [...current, ...selected]);
  }

  function removeExistingImage(publicId: string) {
    setRetainedImages((current) => current.filter((image) => image.publicId !== publicId));
    if (primaryKey === publicId) setPrimaryKey("");
  }

  function removeNewImage(index: number) {
    setNewFiles((current) => current.filter((_, currentIndex) => currentIndex !== index));
    if (primaryKey === `new:${index}`) setPrimaryKey("");
  }

  async function uploadNewImages() {
    const uploaded: ProductImage[] = [];
    for (const [index, file] of newFiles.entries()) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "products");
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      const payload = (await response.json()) as UploadResponse;
      if (!response.ok || !payload.success || !payload.data?.url || !payload.data.publicId) {
        throw new Error(payload.message ?? `Unable to upload image ${index + 1}`);
      }
      uploaded.push({ url: payload.data.url, publicId: payload.data.publicId, isPrimary: false });
    }
    return uploaded;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const pricePaise = parsePositivePaise(price);
    const compareAtPricePaise = compareAtPrice ? parsePositivePaise(compareAtPrice) : undefined;
    const stockNumber = Number(stock);

    if (trimmedName.length < 2 || trimmedName.length > 100) return setError("Product name must be between 2 and 100 characters.");
    if (trimmedDescription.length < 10 || trimmedDescription.length > 5000) return setError("Description must be between 10 and 5,000 characters.");
    if (!category) return setError("Select an active category.");
    if (pricePaise === null) return setError("Selling price must be greater than zero.");
    if (compareAtPrice.length > 0 && compareAtPricePaise === null) return setError("Compare-at price must be greater than zero.");
    if (compareAtPricePaise !== undefined && compareAtPricePaise !== null && compareAtPricePaise < pricePaise) return setError("Compare-at price must be greater than or equal to selling price.");
    if (!Number.isInteger(stockNumber) || stockNumber < 0) return setError("Stock quantity must be a whole number of zero or more.");

    setSaving(true);
    try {
      const uploaded = await uploadNewImages();
      const allImages = [...retainedImages, ...uploaded];
      const selectedPrimaryKey = primaryKey || retainedImages[0]?.publicId || (uploaded.length > 0 ? `new:0` : "");
      const images = allImages.map((image, index) => ({
        ...image,
        isPrimary:
          (index < retainedImages.length
            ? image.publicId
            : `new:${index - retainedImages.length}`) === selectedPrimaryKey,
      }));
      const response = await fetch(`/api/products/${product._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          description: trimmedDescription,
          category,
          pricePaise,
          ...(compareAtPricePaise !== undefined && compareAtPricePaise !== null ? { compareAtPricePaise } : {}),
          stock: stockNumber,
          images,
          isFeatured,
        }),
      });
      const payload = (await response.json()) as { success: boolean; message?: string };
      if (!response.ok || !payload.success) throw new Error(payload.message ?? "Unable to update product");
      await onSaved("Product updated successfully.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update product");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[var(--ink)]/40 px-5 py-8 backdrop-blur-sm sm:items-center" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="edit-product-modal-title" className="w-full max-w-2xl rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-[0_24px_80px_rgba(45,39,36,0.2)] sm:p-8">
        <div className="flex items-start justify-between gap-6">
          <div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">Store workspace</p><h2 id="edit-product-modal-title" className="mt-2 font-serif text-3xl tracking-[-0.04em] text-[var(--ink)]">Edit product</h2></div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close edit product dialog" className="rounded-full px-3 py-2 text-xl text-[var(--muted)] hover:bg-[var(--blush)] disabled:opacity-40">×</button>
        </div>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label htmlFor="edit-product-name" className="mb-2 block text-sm font-medium text-[var(--ink)]">Product name *</label><input id="edit-product-name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div>
            <div><label htmlFor="edit-product-category" className="mb-2 block text-sm font-medium text-[var(--ink)]">Category *</label><select id="edit-product-category" required value={category} onChange={(event) => setCategory(event.target.value)} disabled={categoriesLoading} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]"><option value="">{categoriesLoading ? "Loading categories…" : "Select a category"}</option>{categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></div>
          </div>
          <div><label htmlFor="edit-product-description" className="mb-2 block text-sm font-medium text-[var(--ink)]">Description *</label><textarea id="edit-product-description" required minLength={10} maxLength={5000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full resize-y rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 py-3 text-sm leading-6 text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div>
          <div className="grid gap-5 sm:grid-cols-3">
            <div><label htmlFor="edit-product-price" className="mb-2 block text-sm font-medium text-[var(--ink)]">Selling price (INR) *</label><input id="edit-product-price" required type="number" min="0.01" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div>
            <div><label htmlFor="edit-product-compare-price" className="mb-2 block text-sm font-medium text-[var(--ink)]">Compare-at price (INR)</label><input id="edit-product-compare-price" type="number" min="0.01" step="0.01" value={compareAtPrice} onChange={(event) => setCompareAtPrice(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div>
            <div><label htmlFor="edit-product-stock" className="mb-2 block text-sm font-medium text-[var(--ink)]">Stock quantity</label><input id="edit-product-stock" required type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]" /></div>
          </div>
          <div><label htmlFor="edit-product-images" className="mb-2 block text-sm font-medium text-[var(--ink)]">Product images <span className="font-normal text-[var(--muted)]">(retain, remove or add up to 8)</span></label><input id="edit-product-images" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => handleNewFiles(event.target.files)} className="block w-full rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)] p-4 text-sm text-[var(--muted)] file:mr-3 file:rounded-full file:border-0 file:bg-[var(--blush)] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[var(--brown)]" /><div className="mt-3 space-y-2">{retainedImages.map((image) => <div key={image.publicId} className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--ivory)] px-3 py-2 text-sm"><input type="radio" name="edit-primary-image" checked={primaryKey === image.publicId} onChange={() => setPrimaryKey(image.publicId)} /><span className="truncate text-[var(--brown)]">Existing image</span><button type="button" disabled={saving} onClick={() => removeExistingImage(image.publicId)} className="ml-auto text-xs text-[#7d4037] hover:underline">Remove</button></div>)}{newFiles.map((file, index) => <div key={`${file.name}-${index}`} className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--ivory)] px-3 py-2 text-sm"><input type="radio" name="edit-primary-image" checked={primaryKey === `new:${index}`} onChange={() => setPrimaryKey(`new:${index}`)} /><span className="truncate text-[var(--brown)]">{file.name}</span><button type="button" disabled={saving} onClick={() => removeNewImage(index)} className="ml-auto text-xs text-[#7d4037] hover:underline">Remove</button></div>)}</div><p className="mt-2 text-xs text-[var(--muted)]">Retained images keep their existing Cloudinary URL and public ID. New images upload only when saved.</p></div>
          <label className="flex items-center gap-3 text-sm text-[var(--brown)]"><input type="checkbox" checked={isFeatured} onChange={(event) => setIsFeatured(event.target.checked)} className="h-4 w-4 accent-[var(--brown)]" /> Feature this product</label>
          {error ? <p className="rounded-xl border border-[#c98e83]/40 bg-[#f5e4df] px-4 py-3 text-sm text-[#7d4037]" role="alert">{error}</p> : null}
          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} disabled={saving} className="min-h-12 rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)] hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:opacity-40">Cancel</button><button type="submit" disabled={saving || categoriesLoading || categories.length === 0} className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Uploading and saving…" : "Save changes"}</button></div>
        </form>
      </section>
    </div>
  );
}
