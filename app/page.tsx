import { ArrowUpRightIcon } from "@/components/Icons";
import { Button } from "@/components/Button";
import { SectionHeading } from "@/components/SectionHeading";

export default function Home() {
  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto grid min-h-[680px] max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.9fr_1.1fr] lg:px-12 lg:py-28">
        <div className="relative z-10 max-w-xl">
          <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--gold-dark)]">
            <span className="h-px w-10 bg-[var(--gold)]" /> Handcrafted resin art
          </p>
          <h1 className="max-w-2xl font-serif text-6xl leading-[0.94] tracking-[-0.06em] text-[var(--ink)] sm:text-7xl lg:text-[6.5rem]">
            Objects with a little more <em className="text-[var(--brown)]">soul.</em>
          </h1>
          <p className="mt-8 max-w-md text-base leading-7 text-[var(--muted)] sm:text-lg">
            Thoughtful pieces for considered spaces. Each one is poured, polished
            and finished by hand in our small studio.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-5">
            <Button href="#collections">Explore the collection</Button>
            <Button href="#story" variant="text">Our approach <span className="ml-2">↗</span></Button>
          </div>
        </div>
        <div className="relative mx-auto aspect-[0.86] w-full max-w-[520px]">
          <div className="absolute inset-4 rotate-3 rounded-[48%_52%_44%_56%] bg-[#d4b8a7] shadow-[0_30px_80px_rgba(102,73,58,0.18)] sm:inset-10" />
          <div className="absolute inset-0 overflow-hidden rounded-[52%_48%_55%_45%] bg-[radial-gradient(circle_at_25%_18%,rgba(255,255,255,0.86),transparent_14%),radial-gradient(circle_at_70%_78%,rgba(255,220,199,0.6),transparent_22%),linear-gradient(135deg,#ddc9be_0%,#a87668_48%,#4f413d_100%)]">
            <div className="absolute -right-16 top-20 h-48 w-48 rounded-full border border-white/30 bg-[#e8c5b5]/40 blur-sm" />
            <div className="absolute -bottom-20 left-12 h-64 w-64 rounded-full border border-white/20 bg-[#73514a]/40 blur-sm" />
            <div className="absolute left-[22%] top-[43%] h-20 w-40 rotate-[-28deg] rounded-[50%] border border-white/50 bg-white/20 blur-[1px]" />
          </div>
          <div className="absolute bottom-2 left-0 rounded-2xl border border-[var(--line)] bg-[var(--paper)]/90 px-5 py-4 shadow-[0_18px_50px_rgba(60,43,34,0.1)] backdrop-blur sm:bottom-12 sm:-left-8">
            <p className="font-serif text-xl text-[var(--ink)]">Made slowly.</p>
            <p className="mt-1 text-xs tracking-[0.12em] text-[var(--muted)]">KEPT FOREVER</p>
          </div>
        </div>
      </section>

      <section id="collections" className="border-y border-[var(--line)] bg-[var(--paper)]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
          <SectionHeading
            eyebrow="A point of view"
            title="Pieces that let the room breathe."
            description="A temporary glimpse into the world of Floral Artistry. Our full collection is being shaped with the same care as every piece in the studio."
          />
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              { title: "Botanical forms", note: "Softly wild", className: "from-[#d5c2b5] to-[#8f6f62]" },
              { title: "Quiet color", note: "Subtle statements", className: "from-[#e6d8d0] to-[#c59886]" },
              { title: "Made to keep", note: "Objects with memory", className: "from-[#c4b7a6] to-[#655951]" },
            ].map((item, index) => (
              <a key={item.title} href="#journal" className="group block">
                <div className={`relative aspect-[1.08] overflow-hidden rounded-[1.75rem] bg-gradient-to-br ${item.className}`}>
                  <div className={`absolute ${index === 1 ? "-bottom-16 -right-10" : "-right-12 top-12"} h-48 w-48 rounded-full border border-white/30 bg-white/15 transition-transform duration-500 group-hover:scale-110`} />
                  <div className="absolute inset-x-6 bottom-6 flex items-end justify-between text-white">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-white/70">{item.note}</p>
                      <h3 className="mt-2 font-serif text-3xl tracking-[-0.04em]">{item.title}</h3>
                    </div>
                    <ArrowUpRightIcon className="mb-1 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section id="story" className="mx-auto grid max-w-7xl gap-14 px-5 py-20 sm:px-8 md:grid-cols-[0.8fr_1.2fr] md:items-center lg:px-12 lg:py-32">
        <div className="relative aspect-square max-w-md overflow-hidden rounded-[2rem] bg-[var(--sand)]">
          <div className="absolute inset-8 rounded-[45%_55%_50%_50%] bg-[radial-gradient(circle_at_35%_25%,#fff7ef,transparent_19%),linear-gradient(145deg,#ead8cc,#a27466)]" />
          <p className="absolute bottom-6 left-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/75">Studio notes / 01</p>
        </div>
        <div className="max-w-xl">
          <SectionHeading
            eyebrow="The studio"
            title="A little less perfect. A lot more personal."
            description="Resin has a way of holding onto a moment: a petal, a ripple, a glint of afternoon light. We make pieces that leave room for those small surprises, so every object feels like it belongs only to you."
          />
          <Button href="#journal" variant="text" className="mt-8">Read our story <span className="ml-2">↗</span></Button>
        </div>
      </section>

      <section id="journal" className="bg-[var(--blush)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-16 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-12 lg:py-20">
          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--gold-dark)]">Coming into focus</p>
            <h2 className="max-w-lg font-serif text-4xl leading-tight tracking-[-0.05em] text-[var(--ink)] sm:text-5xl">The shop is almost ready.</h2>
            <p className="mt-5 max-w-md text-sm leading-6 text-[var(--muted)]">Be the first to know when the first collection is ready to find its home.</p>
          </div>
          <Button href="mailto:hello@floralartistry.in" variant="secondary">Say hello <span className="ml-2">↗</span></Button>
        </div>
      </section>
    </div>
  );
}
