import Link from 'next/link';
import { BoxIcon, LoomIcon, ShieldIcon, TruckIcon } from '@/components/Icons';
import { ProductCard } from '@/components/ProductCard';
import { ProductImage } from '@/components/ProductImage';
import { formatPaise } from '@/lib/format';
import { getListing } from '@/lib/server-api';
import { orderMinimumUnits } from '@/lib/static-catalog';
import type { Product } from '@/lib/types';

export default async function Home() {
  let range: Product[] = [];
  try {
    range = (await getListing({ sort: 'featured', size: '48' })).items;
  } catch {
    // Render editorial content even if the catalogue cannot be read.
  }
  const minimum = orderMinimumUnits();
  const fromPrice = range.length ? Math.min(...range.map((p) => p.pricePaise)) : null;
  const heroPicks = range.filter((p) => p.images?.length).slice(0, 3);
  const heroLayout = [
    'absolute left-[2%] top-[12%] w-[44%] -rotate-6',
    'absolute right-[2%] top-[2%] z-10 w-[48%] rotate-3',
    'absolute bottom-0 left-[26%] z-20 w-[42%] -rotate-2',
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_10%,rgb(215_182_174/0.45),transparent),radial-gradient(40rem_30rem_at_0%_100%,rgb(197_164_109/0.18),transparent)]" />
        <div className="container-x relative grid items-center gap-12 py-14 md:grid-cols-[1.05fr_1fr] md:py-24">
          <div className="motion-safe:animate-[fadeup_.8s_ease-out]">
            <p className="eyebrow">Wholesale sarees{fromPrice ? ` · from ${formatPaise(fromPrice)} each` : ''}</p>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.02] text-plum sm:text-6xl lg:text-7xl">
              Sarees for every team, <em className="font-medium text-gold-deep">every occasion.</em>
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
              Lightweight, easy-care sarees with classic motifs and contrast borders — made for staff uniforms, functions, daily wear and gifting.
              {minimum > 1 ? ` Order from ${minimum} sarees and mix any designs and colours.` : ''}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/collections/all" className="btn-primary">Shop sarees</Link>
              <Link href="#how-to-order" className="btn-outline">How ordering works</Link>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-lg" aria-hidden>
            <div className="absolute right-6 top-0 h-40 w-40 rounded-full border border-gold/60" />
            {heroPicks.map((p, i) => (
              <div key={p.slug} className={`${heroLayout[i]} overflow-hidden rounded-[22px] shadow-[0_30px_60px_-25px_rgb(53_36_51/0.55)]`}>
                <ProductImage uid={`hero-${i}`} product={p} variant={p.variants[0]!} priority={i === 1} sizes="(max-width: 768px) 50vw, 24vw" className="aspect-[4/5] w-full" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section aria-label="Why order with us" className="border-y border-line bg-white/50">
        <ul className="container-x grid grid-cols-2 gap-6 py-7 text-sm md:grid-cols-4">
          {([
            [LoomIcon, fromPrice ? `From ${formatPaise(fromPrice)} per saree` : 'Wholesale prices', 'Clear per-piece pricing'],
            [TruckIcon, minimum > 1 ? `Minimum ${minimum} sarees` : 'Any quantity', 'Mix designs and colours'],
            [BoxIcon, 'Order in a minute', 'Straight to us on WhatsApp'],
            [ShieldIcon, 'UPI or cash on delivery', '₹50 delivery per order'],
          ] as const).map(([I, title, sub]) => (
            <li key={title} className="flex items-start gap-3">
              <I className="mt-0.5 shrink-0 text-gold-deep" />
              <span><span className="block font-semibold text-charcoal">{title}</span><span className="text-muted">{sub}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {/* The range */}
      {range.length > 0 && (
        <section className="container-x py-20" aria-labelledby="range-heading">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="eyebrow">The range</p>
              <h2 id="range-heading" className="mt-3 font-display text-4xl text-plum sm:text-5xl">{range.length} designs, ready to order</h2>
            </div>
            <Link href="/collections/all" className="hidden text-sm font-semibold text-gold-deep underline-offset-4 hover:underline sm:block">Filter by colour →</Link>
          </div>
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
            {range.map((p) => <li key={p.slug}><ProductCard product={p} /></li>)}
          </ul>
        </section>
      )}

      {/* How ordering works */}
      <section id="how-to-order" className="scroll-mt-28 bg-plum text-ivory" aria-labelledby="how-heading">
        <div className="container-x py-20">
          <p className="eyebrow text-gold">For staff uniforms, functions and gifting</p>
          <h2 id="how-heading" className="mt-4 font-display text-4xl leading-tight sm:text-5xl">How ordering works</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ['1', 'Fill your bag', minimum > 1 ? `Add at least ${minimum} sarees — mix any designs and colours.` : 'Add the designs and quantities you need.'],
              ['2', 'Tap “Order now”', 'Enter your delivery details and choose UPI or cash on delivery. Your order reaches us instantly by email and WhatsApp.'],
              ['3', 'Pay your way', 'Pay instantly by UPI, or in cash when your sarees arrive. Delivery is a flat ₹50 per order.'],
            ].map(([n, t, d]) => (
              <li key={n} className="flex gap-4 rounded-2xl bg-ivory/10 p-6">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-charcoal">{n}</span>
                <span><span className="block text-lg font-semibold">{t}</span><span className="mt-1 block text-ivory/80">{d}</span></span>
              </li>
            ))}
          </ol>
          <Link href="/collections/all" className="btn mt-10 bg-gold text-charcoal hover:bg-ivory">Start your order</Link>
        </div>
      </section>
    </>
  );
}
