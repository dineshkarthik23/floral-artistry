import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";

import {
  getProductById,
  getRelatedProducts,
} from "@/backend/services/product.service";
import { ProductCard } from "@/components/ProductCard";
import { SectionHeading } from "@/components/SectionHeading";
import { ProductGallery } from "@/app/products/[id]/ProductGallery";
import { PurchasePanel } from "@/app/products/[id]/PurchasePanel";
import { normalizeProductImages } from "@/backend/utils/product-images";

export const instant = false;

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function getProductCategory(product: unknown) {
  const record = product as { category?: { _id?: unknown; name?: string; slug?: string } | null };
  return record.category ?? null;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    return { title: "Piece not found | Floral Artistry" };
  }

  return {
    title: `${product.name} | Floral Artistry`,
    description: product.description,
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  await connection();
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  const category = getProductCategory(product);
  const categoryId = category?._id ? String(category._id) : "";
  const relatedProducts = categoryId
    ? await getRelatedProducts(categoryId, String(product._id), 4)
    : [];
  const images = normalizeProductImages(product).slice(0, 8);
  const primaryImage = images.find((image) => image.isPrimary) ?? images[0];
  const compareAtPrice = product.compareAtPricePaise;
  const hasDiscount = compareAtPrice !== undefined && compareAtPrice > product.pricePaise;
  const discountPercentage = hasDiscount
    ? Math.round(((compareAtPrice - product.pricePaise) / compareAtPrice) * 100)
    : 0;

  return (
    <div className="overflow-hidden">
      <main className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12 lg:py-20">
        <Link href="/products" className="text-sm text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-8">Back to shop</Link>
        <div className="mt-10 grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          <ProductGallery key={String(product._id)} images={images} name={product.name} />

          <div className="self-center">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--gold-dark)]">{category?.name ?? "Floral Artistry"}</p>
            <h1 className="mt-4 font-serif text-5xl leading-[1.02] tracking-[-0.05em] text-[var(--ink)] sm:text-6xl">{product.name}</h1>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="text-2xl text-[var(--ink)]">{currencyFormatter.format(product.pricePaise / 100)}</span>
              {hasDiscount ? <><span className="text-base text-[var(--muted)] line-through">{currencyFormatter.format(compareAtPrice / 100)}</span><span className="rounded-full bg-[var(--blush)] px-3 py-1 text-xs font-medium text-[var(--brown)]">Save {discountPercentage}%</span></> : null}
            </div>
            <p className="mt-8 whitespace-pre-line text-base leading-8 text-[var(--muted)]">{product.description}</p>
            <PurchasePanel
              productId={String(product._id)}
              name={product.name}
              slug={product.slug}
              image={primaryImage?.url}
              pricePaise={product.pricePaise}
              stock={product.stock}
            />
          </div>
        </div>
      </main>

      {relatedProducts.length > 0 ? <section className="border-t border-[var(--line)] bg-[var(--paper)]"><div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24"><SectionHeading eyebrow="You may also like" title="More pieces from this collection." /><div className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">{relatedProducts.map((related) => { const relatedCategory = related.category as unknown as { name?: string } | null; const relatedImages = normalizeProductImages(related); const relatedImage = relatedImages.find((image) => image.isPrimary) ?? relatedImages[0]; return <ProductCard key={String(related._id)} name={related.name} category={relatedCategory?.name ?? "Floral Artistry"} price={currencyFormatter.format(related.pricePaise / 100)} imageUrl={relatedImage?.url} href={`/products/${String(related._id)}`} outOfStock={related.stock <= 0} />; })}</div></div></section> : null}
    </div>
  );
}
