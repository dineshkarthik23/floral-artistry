"use client";

import Image from "next/image";
import { useState } from "react";

type GalleryImage = {
  url: string;
  publicId: string;
};

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedImage = images[selectedIndex];

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-[var(--blush)]">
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
      </div>

      {images.length > 1 ? (
        <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-8">
          {images.map((image, index) => (
            <button
              key={image.publicId}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-label={`View image ${index + 1} of ${images.length}`}
              aria-pressed={selectedIndex === index}
              className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-[var(--blush)] ${selectedIndex === index ? "border-[var(--gold)]" : "border-transparent"}`}
            >
              <Image src={image.url} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
