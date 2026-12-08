"use client";

import Image from "next/image";
import { useState } from "react";

export type ManagedProductImage = {
  key: string;
  src: string;
  label: string;
  file?: File;
};

function PreviewImage({ image }: { image: ManagedProductImage }) {
  return (
    <Image
      src={image.src}
      alt={image.label}
      fill
      draggable={false}
      unoptimized
      sizes="(min-width: 640px) 160px, 40vw"
      className="object-cover"
    />
  );
}

type ProductImageManagerProps = {
  images: ManagedProductImage[];
  primaryKey: string;
  idPrefix: string;
  disabled?: boolean;
  onRemove: (key: string) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onPrimaryChange: (key: string) => void;
};

export function ProductImageManager({
  images,
  primaryKey,
  idPrefix,
  disabled = false,
  onRemove,
  onMove,
  onPrimaryChange,
}: ProductImageManagerProps) {
  const [draggedKey, setDraggedKey] = useState<string | null>(null);

  if (images.length === 0) {
    return <p className="mt-3 text-sm text-[var(--muted)]">No images selected.</p>;
  }

  return (
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {images.map((image, index) => (
        <div
          key={image.key}
          draggable={!disabled}
          onDragStart={(event) => {
            setDraggedKey(image.key);
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", image.key);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const key = event.dataTransfer.getData("text/plain") || draggedKey;
            const fromIndex = images.findIndex((entry) => entry.key === key);
            if (fromIndex >= 0 && fromIndex !== index) onMove(fromIndex, index);
            setDraggedKey(null);
          }}
          onDragEnd={() => setDraggedKey(null)}
          className={`cursor-grab overflow-hidden rounded-2xl border bg-[var(--ivory)] active:cursor-grabbing ${draggedKey === image.key ? "border-[var(--gold)] opacity-60" : "border-[var(--line)]"}`}
        >
          <div className="relative aspect-square bg-[var(--blush)]">
            <PreviewImage image={image} />
            <span className="absolute left-2 top-2 rounded-full bg-[var(--ivory)]/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--brown)]">
              {primaryKey === image.key ? "Primary" : `Image ${index + 1}`}
            </span>
          </div>
          <div className="space-y-2 p-3">
            <p className="truncate text-xs text-[var(--muted)]" title={image.label}>{image.label}</p>
            <label className="flex items-center gap-2 text-xs text-[var(--brown)]">
              <input
                type="radio"
                name={`${idPrefix}-primary-image`}
                checked={primaryKey === image.key}
                disabled={disabled}
                onChange={() => onPrimaryChange(image.key)}
              />
              Use as primary
            </label>
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={`Move image ${index + 1} left`}
                  title="Move earlier"
                  disabled={disabled || index === 0}
                  onClick={() => onMove(index, index - 1)}
                  className="rounded-full border border-[var(--line-strong)] px-2 py-1 text-xs text-[var(--brown)] disabled:opacity-40"
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={`Move image ${index + 1} right`}
                  title="Move later"
                  disabled={disabled || index === images.length - 1}
                  onClick={() => onMove(index, index + 1)}
                  className="rounded-full border border-[var(--line-strong)] px-2 py-1 text-xs text-[var(--brown)] disabled:opacity-40"
                >
                  →
                </button>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemove(image.key)}
                className="text-xs text-[#7d4037] hover:underline disabled:opacity-40"
              >
                Remove
              </button>
            </div>
            <p className="text-[10px] text-[var(--muted)]">Drag to reorder</p>
          </div>
        </div>
      ))}
    </div>
  );
}
