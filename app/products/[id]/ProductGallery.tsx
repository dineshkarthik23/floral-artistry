"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { TouchEvent } from "react";

type GalleryImage = {
  url: string;
  publicId: string;
  isPrimary: boolean;
};

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [selectedIndex, setSelectedIndex] = useState(() => {
    const primaryIndex = images.findIndex((image) => image.isPrimary);
    return primaryIndex < 0 ? 0 : primaryIndex;
  });
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const selectedImage = images[selectedIndex];

  function showPrevious() {
    setSelectedIndex((current) => (current - 1 + images.length) % images.length);
  }

  function showNext() {
    setSelectedIndex((current) => (current + 1) % images.length);
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch || images.length < 2) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    if (deltaX < 0) showNext();
    else showPrevious();
  }

  return (
    <div>
      <div
        className="relative aspect-square overflow-hidden rounded-[2rem] bg-[var(--blush)]"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {selectedImage ? (
          <Image
            src={selectedImage.url}
            alt={name}
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div
            className="absolute inset-0 bg-[radial-gradient(circle_at_28%_24%,rgba(255,255,255,0.9),transparent_22%),radial-gradient(circle_at_72%_74%,rgba(170,109,88,0.5),transparent_26%),linear-gradient(145deg,#ead9cf,#b98473_52%,#67534e)]"
            role="img"
            aria-label={`No image available for ${name}`}
          />
        )}
        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={showPrevious}
              aria-label="View previous product image"
              className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--ivory)]/90 text-xl text-[var(--ink)] shadow-sm transition hover:bg-[var(--ivory)] sm:left-5 sm:h-12 sm:w-12"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={showNext}
              aria-label="View next product image"
              className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--ivory)]/90 text-xl text-[var(--ink)] shadow-sm transition hover:bg-[var(--ivory)] sm:right-5 sm:h-12 sm:w-12"
            >
              ›
            </button>
            <span className="absolute bottom-4 right-4 z-10 rounded-full bg-[var(--ink)]/75 px-3 py-1 text-xs text-[var(--ivory)]">
              {selectedIndex + 1} / {images.length}
            </span>
          </>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:overflow-visible lg:grid-cols-6 xl:grid-cols-8">
          {images.map((image, index) => (
            <button
              key={`${image.publicId}:${index}`}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-label={`View image ${index + 1} of ${images.length}`}
              aria-pressed={selectedIndex === index}
              className={`relative aspect-square w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-[var(--blush)] sm:w-auto ${selectedIndex === index ? "border-[var(--gold)]" : "border-transparent"}`}
            >
              <Image src={image.url} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
