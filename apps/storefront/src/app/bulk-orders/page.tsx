import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CatalogListing, ListingSkeleton, type SearchParams } from '@/components/CatalogListing';

export const metadata: Metadata = { title: 'Bulk orders', description: 'Order sarees in bulk from 10 pieces — mix any designs and colours. Pay by UPI or cash on delivery.' };

export default async function BulkOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  return (
    <div className="container-x py-12">
      <header className="mb-12 grid gap-8 rounded-[26px] bg-plum p-8 text-ivory sm:p-12 md:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="eyebrow text-gold">Bulk orders</p>
          <h1 className="mt-3 font-display text-5xl">Sarees for your whole team</h1>
          <p className="mt-4 max-w-xl text-ivory/85">For staff uniforms, functions, events and gifting. Order from 10 sarees, mix any designs and colours, and pay by UPI or cash on delivery.</p>
        </div>
        <ol className="grid gap-3 text-sm">
          {[
            ['1', 'Choose designs', 'Add any designs and colours to your bag.'],
            ['2', 'Reach 10 sarees', 'The minimum counts across your whole order.'],
            ['3', 'Order now', 'Flat ₹50 delivery. Pay by UPI or cash on delivery.'],
          ].map(([n, t, d]) => (
            <li key={n} className="flex gap-4 rounded-xl bg-ivory/10 p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-charcoal">{n}</span>
              <span><span className="block font-semibold">{t}</span><span className="text-ivory/75">{d}</span></span>
            </li>
          ))}
        </ol>
      </header>
      <Suspense key={JSON.stringify(sp)} fallback={<ListingSkeleton />}>
        <CatalogListing collection="bulk-orders" searchParams={sp} basePath="/bulk-orders" />
      </Suspense>
    </div>
  );
}
