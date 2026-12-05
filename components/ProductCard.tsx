import Image from "next/image";
import Link from "next/link";

type ProductCardProps = {
  name: string;
  category: string;
  price?: string;
  imageUrl?: string;
  href?: string;
  outOfStock?: boolean;
};

export function ProductCard({
  name,
  category,
  price,
  imageUrl,
  href = "#featured",
  outOfStock = false,
}: ProductCardProps) {
  return (
    <Link href={href} className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)]">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-[var(--blush)]">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_24%,rgba(255,255,255,0.9),transparent_22%),radial-gradient(circle_at_72%_74%,rgba(170,109,88,0.5),transparent_26%),linear-gradient(145deg,#ead9cf,#b98473_52%,#67534e)]" aria-hidden="true" />
        )}
        <span className="absolute left-4 top-4 rounded-full bg-[var(--ivory)]/85 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brown)]">
          {category}
        </span>
        {outOfStock ? (
          <span className="absolute bottom-4 left-4 rounded-full bg-[var(--ink)]/85 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ivory)]">
            Sold out
          </span>
        ) : null}
      </div>
      <div className="flex items-start justify-between gap-4 px-1 pt-4">
        <h3 className="font-serif text-xl text-[var(--ink)]">{name}</h3>
        {price ? <span className="pt-1 text-sm text-[var(--muted)]">{price}</span> : null}
      </div>
    </Link>
  );
}
