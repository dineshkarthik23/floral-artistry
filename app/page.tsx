import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import { ArrowUpRightIcon, InstagramIcon, MailIcon, PhoneIcon } from "@/components/Icons";
import { Button } from "@/components/Button";
import { ProductCard } from "@/components/ProductCard";
import { SectionHeading } from "@/components/SectionHeading";
import { getAllCategories } from "@/backend/services/category.service";
import { getFeaturedProducts } from "@/backend/services/product.service";
import { CloudinaryImage } from "@/components/CloudinaryImage";

export const instant = false;

type HomepageCategory = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
};

type HomepageProduct = {
  id: string;
  name: string;
  pricePaise: number;
  stock: number;
  imageUrl?: string;
  categoryName: string;
};

function serializeCategory(category: {
  _id: unknown;
  name: string;
  slug: string;
  description?: string;
  image?: string;
}): HomepageCategory {
  return {
    id: String(category._id),
    name: category.name,
    slug: category.slug,
    ...(category.description ? { description: category.description } : {}),
    ...(category.image ? { image: category.image } : {}),
  };
}

function serializeProduct(product: unknown): HomepageProduct {
  const record = product as {
    _id: unknown;
    name: string;
    pricePaise: number;
    stock: number;
    images?: Array<{ url: string; isPrimary: boolean }>;
    category?: { name?: string } | null;
  };
  const primaryImage = record.images?.find((image) => image.isPrimary) ?? record.images?.[0];

  return {
    id: String(record._id),
    name: record.name,
    pricePaise: record.pricePaise,
    stock: record.stock,
    ...(primaryImage?.url ? { imageUrl: primaryImage.url } : {}),
    categoryName: record.category?.name ?? "Floral Artistry",
  };
}

async function getHomepageData() {
  try {
    const [categoryDocuments, productDocuments] = await Promise.all([
      getAllCategories(),
      getFeaturedProducts(3),
    ]);

    return {
      categories: categoryDocuments.map(serializeCategory),
      products: productDocuments.map(serializeProduct),
      error: null,
    };
  } catch (error) {
    console.error("Homepage data error:", error);
    return {
      categories: [],
      products: [],
      error: "We could not load the latest studio pieces right now.",
    };
  }
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default async function Home() {
  await connection();
  const { categories, products, error } = await getHomepageData();

  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto grid min-h-[680px] max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.9fr_1.1fr] lg:px-12 lg:py-28">
        <div className="relative z-10 max-w-xl">
          <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--gold-dark)]"><span className="h-px w-10 bg-[var(--gold)]" /> Handcrafted resin art</p>
          <h1 className="max-w-2xl font-serif text-6xl leading-[0.94] tracking-[-0.06em] text-[var(--ink)] sm:text-7xl lg:text-[6.5rem]">Objects with a little more <em className="text-[var(--brown)]">soul.</em></h1>
          <p className="mt-8 max-w-md text-base leading-7 text-[var(--muted)] sm:text-lg">Thoughtful pieces for considered spaces. Each one is poured, polished and finished by hand in our small studio.</p>
          <div className="mt-10 flex flex-wrap items-center gap-5"><Button href="#collections">Explore the collection</Button><Button href="#story" variant="text">Our approach <span className="ml-2">↗</span></Button></div>
        </div>
        <div className="relative mx-auto aspect-[0.86] w-full max-w-[520px]">
          <div className="absolute inset-4 rotate-3 rounded-[48%_52%_44%_56%] bg-[#d4b8a7] shadow-[0_30px_80px_rgba(102,73,58,0.18)] sm:inset-10" />
          <div className="absolute inset-0 overflow-hidden rounded-[52%_48%_55%_45%] bg-[radial-gradient(circle_at_25%_18%,rgba(255,255,255,0.86),transparent_14%),radial-gradient(circle_at_70%_78%,rgba(255,220,199,0.6),transparent_22%),linear-gradient(135deg,#ddc9be_0%,#a87668_48%,#4f413d_100%)]"><div className="absolute -right-16 top-20 h-48 w-48 rounded-full border border-white/30 bg-[#e8c5b5]/40 blur-sm" /><div className="absolute -bottom-20 left-12 h-64 w-64 rounded-full border border-white/20 bg-[#73514a]/40 blur-sm" /><div className="absolute left-[22%] top-[43%] h-20 w-40 rotate-[-28deg] rounded-[50%] border border-white/50 bg-white/20 blur-[1px]" /></div>
          <div className="absolute bottom-2 left-0 rounded-2xl border border-[var(--line)] bg-[var(--paper)]/90 px-5 py-4 shadow-[0_18px_50px_rgba(60,43,34,0.1)] backdrop-blur sm:bottom-12 sm:-left-8"><p className="font-serif text-xl text-[var(--ink)]">Made slowly.</p><p className="mt-1 text-xs tracking-[0.12em] text-[var(--muted)]">KEPT FOREVER</p></div>
        </div>
      </section>

      <section id="collections" className="border-y border-[var(--line)] bg-[var(--paper)]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
          <SectionHeading eyebrow="A point of view" title="Pieces that let the room breathe." description="Explore the collections taking shape in the Floral Artistry studio, each one made with the same care as every individual piece." />
          {error ? <p className="mt-10 rounded-2xl border border-[#c98e83]/40 bg-[#f5e4df] px-5 py-4 text-sm text-[#7d4037]" role="alert">{error}</p> : null}
          {categories.length > 0 ? <div className="mt-14 grid gap-5 md:grid-cols-3">{categories.map((category) => <Link key={category.id} href={`/categories/${category.slug}`} className="group block"><div className="relative aspect-[1.08] overflow-hidden rounded-[1.75rem] bg-[var(--sand)]">{category.image ? <CloudinaryImage src={category.image} alt={category.name} sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" /> : <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.8),transparent_20%),linear-gradient(135deg,#d5c2b5,#8f6f62)]" aria-hidden="true" />}<div className="absolute inset-0 bg-gradient-to-t from-[var(--ink)]/75 via-transparent to-transparent" /><div className="absolute inset-x-6 bottom-6 flex items-end justify-between text-white"><div><p className="text-xs uppercase tracking-[0.18em] text-white/70">Collection</p><h3 className="mt-2 font-serif text-3xl tracking-[-0.04em]">{category.name}</h3></div><ArrowUpRightIcon className="mb-1 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" /></div></div></Link>)}</div> : <div className="mt-14 rounded-2xl border border-dashed border-[var(--line-strong)] px-6 py-12 text-center text-sm text-[var(--muted)]">Our collections are being prepared in the studio. Check back soon.</div>}
        </div>
      </section>

      <section id="featured" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <SectionHeading eyebrow="Selected pieces" title="Made to find a place in your story." description="A few featured works from the current studio collection." />
        {products.length > 0 ? <div className="mt-14 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product.id} name={product.name} category={product.categoryName} price={currencyFormatter.format(product.pricePaise / 100)} imageUrl={product.imageUrl} href={`/products/${product.id}`} outOfStock={product.stock <= 0} />)}</div> : <div className="mt-14 rounded-2xl border border-dashed border-[var(--line-strong)] px-6 py-12 text-center text-sm text-[var(--muted)]">Featured pieces will appear here as the collection grows.</div>}
      </section>

      <section id="story" className="mx-auto grid max-w-7xl gap-14 px-5 py-20 sm:px-8 md:grid-cols-[0.8fr_1.2fr] md:items-center lg:px-12 lg:py-32"><div className="relative aspect-square max-w-md overflow-hidden rounded-[2rem] bg-[var(--sand)]"><div className="absolute inset-8 rounded-[45%_55%_50%_50%] bg-[radial-gradient(circle_at_35%_25%,#fff7ef,transparent_19%),linear-gradient(145deg,#ead8cc,#a27466)]" /><p className="absolute bottom-6 left-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/75">Studio notes / 01</p></div><div className="max-w-xl"><SectionHeading eyebrow="The studio" title="A little less perfect. A lot more personal." description="Resin has a way of holding onto a moment: a petal, a ripple, a glint of afternoon light. We make pieces that leave room for those small surprises, so every object feels like it belongs only to you." /><Button href="#collections" variant="text" className="mt-8">Explore the collections <span className="ml-2">↗</span></Button></div></section>
      <section id="about-us" className="border-y border-[var(--line)] bg-[var(--paper)]">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:items-center lg:gap-20 lg:px-12 lg:py-28">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] bg-[var(--sand)] shadow-[0_24px_70px_rgba(75,53,43,0.12)]">
            <Image src="/images/meenakshi-about.png" alt="Meenakshi holding a handmade resin clock" fill sizes="(min-width: 768px) 42vw, 100vw" className="object-cover" />
          </div>
          <div className="max-w-xl">
            <SectionHeading eyebrow="About us" title="Made from memories, with heart." />
            <div className="mt-7 space-y-6 text-base leading-8 text-[var(--muted)] sm:text-lg">
              <p>Hi, I&apos;m Meenakshi, a self-taught resin artist. ❤️ What began as a passion during my school days has now blossomed into my little business. I lovingly preserve your precious flowers and transform real blooms into timeless, handcrafted jewellery.</p>
              <p className="font-serif text-2xl italic leading-9 text-[var(--brown)]">“Turning your beautiful memories into everlasting treasures, one bloom at a time.” 🌸</p>
            </div>
          </div>
        </div>
      </section>

      <section id="contact-us" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-2xl text-center"><SectionHeading eyebrow="Contact us" title="Let’s make something meaningful." description="Have a question about preserving your flowers or finding the right piece? We would love to hear from you." /></div>
        <div className="mt-14 grid gap-4 md:grid-cols-3">
          <a href="tel:9952737222" className="group rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-7 text-center transition-colors hover:border-[var(--gold)]"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--blush)] text-[var(--brown)]"><PhoneIcon size={22} /></span><h3 className="mt-5 font-serif text-2xl text-[var(--ink)]">Phone</h3><p className="mt-2 text-sm text-[var(--muted)]">9952737222</p></a>
          <a href="mailto:floralartistrybymeenu@gmail.com" className="group rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-7 text-center transition-colors hover:border-[var(--gold)]"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--blush)] text-[var(--brown)]"><MailIcon size={22} /></span><h3 className="mt-5 font-serif text-2xl text-[var(--ink)]">Email</h3><p className="mt-2 break-words text-sm text-[var(--muted)]">floralartistrybymeenu@gmail.com</p></a>
          <a href="https://www.instagram.com/_floralartistry._/" target="_blank" rel="noreferrer" className="group rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-7 text-center transition-colors hover:border-[var(--gold)]"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--blush)] text-[var(--brown)]"><InstagramIcon size={22} /></span><h3 className="mt-5 font-serif text-2xl text-[var(--ink)]">Instagram</h3><p className="mt-2 text-sm text-[var(--muted)]">@_floralartistry._</p></a>
        </div>
      </section>
    </div>
  );
}
