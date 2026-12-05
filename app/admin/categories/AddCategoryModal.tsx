"use client";

import { FormEvent, useState } from "react";

type CategoryForEdit = {
  _id: string;
  name: string;
  description?: string;
  image?: string;
};

type CategoryModalProps = {
  mode: "add" | "edit";
  category?: CategoryForEdit;
  existingCategories: Array<{ _id: string; name: string }>;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
};

type UploadResponse = {
  success: boolean;
  data?: { url: string; publicId: string };
  message?: string;
};

type CategoryResponse = {
  success: boolean;
  message?: string;
};

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageSize = 5 * 1024 * 1024;

export function CategoryModal({
  mode,
  category,
  existingCategories,
  onClose,
  onSaved,
}: CategoryModalProps) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState(category?.image ?? "");
  const [imagePreview, setImagePreview] = useState<string | null>(
    category?.image ?? null
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isEditing = mode === "edit";

  function handleImageChange(file: File | undefined) {
    if (!file) return;

    if (!allowedImageTypes.includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are allowed.");
      return;
    }

    if (file.size === 0 || file.size > maxImageSize) {
      setError("Category images must be between 1 byte and 5 MB.");
      return;
    }

    setError(null);
    setImageFile(file);
    setImageUrl("");
    setImagePreview(URL.createObjectURL(file));
  }

  async function uploadImage() {
    if (!imageFile) return imageUrl || null;

    const formData = new FormData();
    formData.append("file", imageFile);
    formData.append("folder", "categories");

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const payload = (await response.json()) as UploadResponse;

    if (!response.ok || !payload.success || !payload.data) {
      throw new Error(payload.message ?? "Unable to upload category image");
    }

    return payload.data.url;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Category name is required.");
      return;
    }

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError("Category name must be between 2 and 80 characters.");
      return;
    }

    if (
      existingCategories.some(
        (existingCategory) =>
          existingCategory._id !== category?._id &&
          existingCategory.name.toLowerCase() === trimmedName.toLowerCase()
      )
    ) {
      setError("A category with this name already exists.");
      return;
    }

    setSaving(true);

    try {
      const image = await uploadImage();
      const endpoint = isEditing
        ? `/api/categories/${category?._id}`
        : "/api/categories";
      const response = await fetch(endpoint, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(image ? { image } : {}),
        }),
      });
      const payload = (await response.json()) as CategoryResponse;

      if (!response.ok || !payload.success) {
        throw new Error(
          payload.message ??
            (isEditing ? "Unable to update category" : "Unable to create category")
        );
      }

      await onSaved(
        isEditing
          ? "Category updated successfully."
          : "Category created successfully."
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : isEditing
            ? "Unable to update category"
            : "Unable to create category"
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
        aria-labelledby="category-modal-title"
        className="w-full max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-[0_24px_80px_rgba(45,39,36,0.2)] sm:p-8"
      >
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">
              Store workspace
            </p>
            <h2
              id="category-modal-title"
              className="mt-2 font-serif text-3xl tracking-[-0.04em] text-[var(--ink)]"
            >
              {isEditing ? "Edit category" : "Add category"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close category dialog"
            className="rounded-full px-3 py-2 text-xl text-[var(--muted)] transition-colors hover:bg-[var(--blush)] hover:text-[var(--ink)] disabled:opacity-40"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="category-name" className="mb-2 block text-sm font-medium text-[var(--ink)]">
              Category name <span className="text-[var(--gold-dark)]">*</span>
            </label>
            <input
              id="category-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Botanical Trays"
              className="min-h-12 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]"
            />
            <p className="mt-2 text-xs text-[var(--muted)]">
              The slug is generated automatically when the name changes.
            </p>
          </div>

          <div>
            <label htmlFor="category-description" className="mb-2 block text-sm font-medium text-[var(--ink)]">
              Description
            </label>
            <textarea
              id="category-description"
              maxLength={500}
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="A short description for this collection"
              className="w-full resize-y rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)] px-4 py-3 text-sm leading-6 text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold-light)]"
            />
          </div>

          <div>
            <label htmlFor="category-image" className="mb-2 block text-sm font-medium text-[var(--ink)]">
              Category image <span className="font-normal text-[var(--muted)]">(optional)</span>
            </label>
            <div className="flex flex-col gap-4 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)] p-4 sm:flex-row sm:items-center">
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreview}
                  alt="Category preview"
                  className="h-20 w-20 rounded-xl object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <input
                  id="category-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => handleImageChange(event.target.files?.[0])}
                  className="block w-full text-sm text-[var(--muted)] file:mr-3 file:rounded-full file:border-0 file:bg-[var(--blush)] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[var(--brown)]"
                />
                <p className="mt-2 text-xs text-[var(--muted)]">
                  JPEG, PNG or WebP, up to 5 MB. A replacement is uploaded to the categories folder.
                </p>
              </div>
            </div>
          </div>

          {error ? (
            <p className="rounded-xl border border-[#c98e83]/40 bg-[#f5e4df] px-4 py-3 text-sm text-[#7d4037]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-12 rounded-full border border-[var(--line-strong)] px-6 text-sm text-[var(--brown)] transition-colors hover:border-[var(--gold)] hover:bg-[var(--blush)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 rounded-full bg-[var(--ink)] px-6 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--brown)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? isEditing
                  ? "Saving changes…"
                  : "Saving category…"
                : isEditing
                  ? "Save changes"
                  : "Add category"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
