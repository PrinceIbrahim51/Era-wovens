'use client';
// =====================================================================================================
// LEGACY (disabled 2026-12-23) — bag backed by the backend cart-service, with regular/bulk tabs and checkout
// Kept for reference at the owner's request; it does not run. The live site now uses the Order-now
// flow (browser bag → /order → email + WhatsApp to the owner). To restore: uncomment this block and
// remove the new implementation below it.
// =====================================================================================================
// 'use client';
// import Link from 'next/link';
// import { useRouter, useSearchParams } from 'next/navigation';
// import { useCallback, useEffect, useState } from 'react';
// import { ProductArt } from '@/components/ProductArt';
// import { useCartSummary, useOrderingOpen, useToast } from '@/components/Providers';
// import { api, ApiError } from '@/lib/api';
// import { formatPaise } from '@/lib/format';
// import { LINE_ISSUES } from '@/lib/messages';
// import type { Cart, CartLine, CartType } from '@/lib/types';
//
// export function CartView() {
//   const params = useSearchParams();
//   const router = useRouter();
//   const type: CartType = params.get('type') === 'bulk' ? 'BULK' : 'REGULAR';
//   const [cart, setCart] = useState<Cart | null>(null);
//   const [error, setError] = useState<string | null>(null);
//   const [busy, setBusy] = useState<string | null>(null);
//   const toast = useToast();
//   const { summary, refresh } = useCartSummary();
//   const open = useOrderingOpen();
//
//   const load = useCallback(() => {
//     setError(null);
//     api<Cart>(`/api/v1/cart?type=${type}`).then(setCart).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load your bag.'));
//   }, [type]);
//   useEffect(() => { if (open) { setCart(null); load(); } }, [load, open]);
//
//   if (!open) return <OrderingNotOpen />;
//
//   async function mutate(line: CartLine, quantity: number | null) {
//     setBusy(line.itemId);
//     try {
//       const next = quantity === null
//         ? await api<Cart>(`/api/v1/cart/items/${line.itemId}`, { method: 'DELETE' })
//         : await api<Cart>(`/api/v1/cart/items/${line.itemId}`, { method: 'PATCH', json: { quantity } });
//       setCart(next);
//       refresh();
//     } catch (e) {
//       toast({ tone: 'error', message: e instanceof ApiError ? e.message : 'Could not update your bag.' });
//       load();
//     } finally {
//       setBusy(null);
//     }
//   }
//
//   const tabs: [CartType, string, number][] = [['REGULAR', 'Bag', summary.regularUnits], ['BULK', 'Bulk order', summary.bulkUnits]];
//
//   return (
//     <>
//       <h1 className="font-display text-5xl text-plum">Your bag</h1>
//       <div role="tablist" aria-label="Cart type" className="mt-8 inline-flex rounded-full border border-line bg-white p-1">
//         {tabs.map(([t, label, n]) => (
//           <button key={t} role="tab" aria-selected={type === t} type="button"
//             onClick={() => router.replace(t === 'BULK' ? '/cart?type=bulk' : '/cart')}
//             className={`rounded-full px-5 py-2 text-sm font-semibold transition ${type === t ? 'bg-plum text-ivory' : 'text-plum hover:bg-ivory-deep'}`}>
//             {label} {n > 0 ? <span className="ml-1 opacity-75">({n})</span> : null}
//           </button>
//         ))}
//       </div>
//       {type === 'BULK' && <p className="mt-3 text-sm text-muted">Bulk orders are checked out separately from your regular bag.</p>}
//
//       {error ? (
//         <div className="card mt-10 p-10 text-center" role="alert">
//           <p className="text-danger">{error}</p>
//           <button className="btn-outline mt-4" onClick={load}>Retry</button>
//         </div>
//       ) : !cart ? (
//         <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]" aria-busy="true">
//           <div className="space-y-4">{[0, 1].map((i) => <div key={i} className="skeleton h-36" />)}</div>
//           <div className="skeleton h-64" />
//         </div>
//       ) : cart.lines.length === 0 ? (
//         <div className="card mt-10 px-8 py-20 text-center">
//           <h2 className="font-display text-3xl text-plum">{type === 'BULK' ? 'Your bulk order is empty' : 'Your bag is empty'}</h2>
//           <p className="mt-3 text-muted">{type === 'BULK' ? 'Add 10 or more pieces from the bulk collection.' : 'Discover handwoven sarees for every occasion.'}</p>
//           <Link href={type === 'BULK' ? '/bulk-orders' : '/collections/all'} className="btn-primary mt-8">{type === 'BULK' ? 'Browse bulk styles' : 'Start shopping'}</Link>
//         </div>
//       ) : (
//         <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
//           <ul className="divide-y divide-line border-y border-line" aria-label="Items">
//             {cart.lines.map((l) => (
//               <li key={l.itemId} className={`flex gap-5 py-6 transition ${busy === l.itemId ? 'opacity-50' : ''}`}>
//                 <Link href={l.productSlug ? `/products/${l.productSlug}` : '#'} className="w-24 shrink-0 overflow-hidden rounded-xl bg-ivory-deep sm:w-28">
//                   {l.motif && l.colorHex && l.accentHex
//                     ? <ProductArt uid={`cart-${l.sku}`} motif={l.motif} base={l.colorHex} accent={l.accentHex} className="aspect-[4/5] w-full" />
//                     : <div className="aspect-[4/5]" />}
//                 </Link>
//                 <div className="flex min-w-0 flex-1 flex-col">
//                   <div className="flex justify-between gap-4">
//                     <div>
//                       <h2 className="font-display text-xl text-charcoal">{l.productName}</h2>
//                       <p className="text-sm text-muted">{[l.colorName, l.fabric].filter(Boolean).join(' · ')}</p>
//                       {l.unitPricePaise ? <p className="mt-1 text-sm">{formatPaise(l.unitPricePaise)} {type === 'BULK' ? 'per piece (bulk)' : 'each'}</p> : null}
//                     </div>
//                     <p className="font-semibold">{l.lineTotalPaise !== undefined ? formatPaise(l.lineTotalPaise) : '—'}</p>
//                   </div>
//                   {l.issue && <p className="mt-2 text-sm font-medium text-danger" role="alert">{LINE_ISSUES[l.issue] ?? 'Needs attention.'}</p>}
//                   <div className="mt-auto flex items-center gap-4 pt-3">
//                     <label className="flex items-center gap-2 text-sm">
//                       <span className="text-muted">Qty</span>
//                       <select value={l.quantity} disabled={busy === l.itemId} onChange={(e) => mutate(l, Number(e.target.value))}
//                         className="rounded-full border border-line bg-white px-3 py-1.5" aria-label={`Quantity for ${l.productName}`}>
//                         {qtyOptions(l, type).map((n) => <option key={n} value={n}>{n}</option>)}
//                       </select>
//                     </label>
//                     <button type="button" className="text-sm text-muted underline underline-offset-4 hover:text-danger" disabled={busy === l.itemId}
//                       onClick={() => mutate(l, null)}>Remove</button>
//                   </div>
//                 </div>
//               </li>
//             ))}
//           </ul>
//
//           <aside className="card h-fit p-6 lg:sticky lg:top-28" aria-label="Summary">
//             <h2 className="font-display text-2xl text-plum">Summary</h2>
//             {cart.bulk && (
//               <div className="mt-5">
//                 <div className="flex justify-between text-sm"><span>Bulk minimum</span><span className="font-semibold">{cart.bulk.units} / {cart.bulk.minimumUnits} pieces</span></div>
//                 <div className="mt-2 h-2 overflow-hidden rounded-full bg-ivory-deep" role="progressbar" aria-valuemin={0} aria-valuemax={cart.bulk.minimumUnits}
//                   aria-valuenow={Math.min(cart.bulk.units, cart.bulk.minimumUnits)} aria-label="Progress to bulk minimum">
//                   <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.min(100, (cart.bulk.units / cart.bulk.minimumUnits) * 100)}%` }} />
//                 </div>
//                 {!cart.bulk.met && <p className="mt-2 text-sm text-gold-deep">Add {Math.max(0, cart.bulk.minimumUnits - cart.bulk.units)} more {cart.bulk.allowMixedSkus ? 'pieces (any bulk styles)' : 'of each style'} to check out.</p>}
//               </div>
//             )}
//             <dl className="mt-5 space-y-2 text-sm">
//               <div className="flex justify-between"><dt>Subtotal ({cart.units} {cart.units === 1 ? 'piece' : 'pieces'})</dt><dd className="font-semibold">{formatPaise(cart.subtotalPaise)}</dd></div>
//               <div className="flex justify-between text-muted"><dt>Shipping & offers</dt><dd>At checkout</dd></div>
//             </dl>
//             <p className="mt-3 text-xs text-muted">Prices include GST. Your final total is confirmed securely at checkout.</p>
//             {cart.readyForCheckout ? (
//               <Link href={type === 'BULK' ? '/checkout?type=bulk' : '/checkout'} className="btn-primary mt-6 w-full">Checkout</Link>
//             ) : (
//               <button className="btn-primary mt-6 w-full" disabled>Checkout</button>
//             )}
//             {!cart.readyForCheckout && cart.lines.some((l) => l.issue) && <p className="mt-2 text-xs text-danger">Resolve the highlighted items to continue.</p>}
//           </aside>
//         </div>
//       )}
//     </>
//   );
// }
//
// function qtyOptions(l: CartLine, type: CartType): number[] {
//   const max = Math.max(l.quantity, Math.min(l.maxQuantity || l.quantity, type === 'BULK' ? 500 : 10));
//   if (max <= 30) return Array.from({ length: max }, (_, i) => i + 1);
//   const steps = new Set<number>([...Array.from({ length: 30 }, (_, i) => i + 1), 40, 50, 75, 100, 150, 200, 300, 400, 500, l.quantity]);
//   return [...steps].filter((n) => n <= max).sort((a, b) => a - b);
// }
//
// export function OrderingNotOpen() {
//   return (
//     <div className="card mx-auto max-w-xl px-8 py-16 text-center">
//       <p className="eyebrow">Catalogue preview</p>
//       <h1 className="mt-3 font-display text-4xl text-plum">Ordering opens soon</h1>
//       <p className="mt-3 text-muted">Browse the collection and save your favourites to your wishlist — they’ll be waiting when our store opens.</p>
//       <div className="mt-8 flex justify-center gap-3"><Link href="/collections/all" className="btn-primary">Browse sarees</Link><Link href="/wishlist" className="btn-outline">Wishlist</Link></div>
//     </div>
//   );
// }
// ===================================================================================================== END LEGACY

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { ProductArt } from '@/components/ProductArt';
import { MAX_LINE_QUANTITY, useLocalCart } from '@/components/Providers';
import { formatPaise } from '@/lib/format';
import type { Motif } from '@/lib/types';

export interface StoreItem {
  sku: string; slug: string; name: string; variant: string; unitPricePaise: number; minQuantity: number; available: boolean;
  image: string | null; motif: Motif; colorHex: string; accentHex: string; fabric: string;
}

/** Looks up current names, photos and prices for the SKUs in the browser bag (display only). */
export function useStoreItems(skus: string[]) {
  const key = skus.join(',');
  const [items, setItems] = useState<Record<string, StoreItem> | null>(null);
  const [orderMinimum, setOrderMinimum] = useState(1);
  const [deliveryPaise, setDeliveryPaise] = useState(0);
  const [paymentMethods, setPaymentMethods] = useState<('UPI' | 'COD')[]>([]); // empty until loaded
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!key) { setItems({}); return; }
    let live = true;
    setError(false);
    fetch(`/api/store/products?skus=${encodeURIComponent(key)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { items: StoreItem[]; orderMinimumUnits?: number; deliveryChargePaise?: number; paymentMethods?: ('UPI' | 'COD')[] }) => {
        if (!live) return;
        setItems(Object.fromEntries(d.items.map((i) => [i.sku, i])));
        setOrderMinimum(d.orderMinimumUnits ?? 1);
        setDeliveryPaise(d.deliveryChargePaise ?? 0);
        setPaymentMethods(d.paymentMethods?.length ? d.paymentMethods : ['COD']);
      })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [key]);
  return { items, error, orderMinimum, deliveryPaise, paymentMethods };
}

/** Progress towards the order-wide minimum (e.g. 10 sarees, any designs). */
export function MinimumProgress({ units, minimum }: { units: number; minimum: number }) {
  if (minimum <= 1) return null;
  const met = units >= minimum;
  return (
    <div className="mt-5">
      <div className="flex justify-between text-sm"><span>Minimum order</span><span className="font-semibold">{Math.min(units, minimum)} / {minimum} sarees</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ivory-deep" role="progressbar" aria-valuemin={0} aria-valuemax={minimum}
        aria-valuenow={Math.min(units, minimum)} aria-label="Progress to the minimum order">
        <div className={`h-full rounded-full transition-all ${met ? 'bg-success' : 'bg-gold'}`} style={{ width: `${Math.min(100, (units / minimum) * 100)}%` }} />
      </div>
      <p className={`mt-2 text-sm ${met ? 'text-success' : 'text-gold-deep'}`}>
        {met ? 'Minimum reached — you can order now.' : `Add ${minimum - units} more ${minimum - units === 1 ? 'saree' : 'sarees'} — mix any designs and colours.`}
      </p>
    </div>
  );
}

export function lineIssue(item: StoreItem | undefined, quantity: number): string | null {
  if (!item) return 'This saree is no longer listed — please remove it.';
  if (!item.available) return 'Currently out of stock — please remove it.';
  if (quantity < item.minQuantity) return `Minimum ${item.minQuantity} pieces for this saree.`;
  return null;
}

export function CartView() {
  const cart = useLocalCart();
  const { items, error, orderMinimum, deliveryPaise } = useStoreItems(cart.items.map((i) => i.sku));

  if (!cart.ready || (cart.items.length > 0 && !items && !error)) {
    return (
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]" aria-busy="true">
        <div className="space-y-4">{[0, 1].map((i) => <div key={i} className="skeleton h-36" />)}</div>
        <div className="skeleton h-64" />
      </div>
    );
  }
  if (cart.items.length === 0) {
    return (
      <>
        <h1 className="font-display text-5xl text-plum">Your bag</h1>
        <div className="card mt-10 px-8 py-20 text-center">
          <h2 className="font-display text-3xl text-plum">Your bag is empty</h2>
          <p className="mt-3 text-muted">Add sarees to your bag, then tap “Order now” — your order comes straight to us.</p>
          <Link href="/collections/all" className="btn-primary mt-8">Start shopping</Link>
        </div>
      </>
    );
  }

  const lines = cart.items.map((i) => ({ ...i, item: items?.[i.sku], issue: items ? lineIssue(items[i.sku], i.quantity) : null }));
  const subtotal = lines.reduce((n, l) => n + (l.item ? l.item.unitPricePaise * l.quantity : 0), 0);
  const ready = !error && lines.every((l) => !l.issue) && cart.units >= orderMinimum;

  return (
    <>
      <h1 className="font-display text-5xl text-plum">Your bag</h1>
      {error && <p role="alert" className="mt-6 rounded-xl border border-danger/30 bg-white px-5 py-4 text-sm text-danger">We couldn’t load current prices. Check your connection and refresh.</p>}
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <ul className="divide-y divide-line border-y border-line" aria-label="Items">
          {lines.map((l) => (
            <li key={l.sku} className="flex gap-5 py-6">
              <Link href={`/products/${l.slug}`} className="relative w-24 shrink-0 overflow-hidden rounded-xl bg-ivory-deep sm:w-28">
                <div className="relative aspect-[4/5]">
                  {l.item?.image
                    ? <Image src={l.item.image} alt="" fill sizes="112px" className="object-cover" />
                    : l.item ? <ProductArt uid={`cart-${l.sku}`} motif={l.item.motif} base={l.item.colorHex || '#7A5B23'} accent={l.item.accentHex || '#C5A46D'} className="absolute inset-0 h-full w-full" /> : null}
                </div>
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl text-charcoal">{l.item?.name ?? 'Unavailable item'}</h2>
                    {l.item && <p className="text-sm text-muted">{[l.item.variant, l.item.fabric].filter(Boolean).join(' · ')}</p>}
                    {l.item && <p className="mt-1 text-sm">{formatPaise(l.item.unitPricePaise)} each</p>}
                  </div>
                  <p className="font-semibold">{l.item ? formatPaise(l.item.unitPricePaise * l.quantity) : '—'}</p>
                </div>
                {l.issue && <p className="mt-2 text-sm font-medium text-danger" role="alert">{l.issue}</p>}
                <div className="mt-auto flex items-center gap-4 pt-3">
                  <label className="flex items-center gap-2 text-sm">
                    <span className="text-muted">Qty</span>
                    <input type="number" inputMode="numeric" min={l.item?.minQuantity ?? 1} max={MAX_LINE_QUANTITY} value={l.quantity}
                      onChange={(e) => cart.setQuantity(l.sku, parseInt(e.target.value || '1', 10))}
                      className="w-20 rounded-full border border-line bg-white px-3 py-1.5 text-center" aria-label={`Quantity for ${l.item?.name ?? l.sku}`} />
                  </label>
                  <button type="button" className="text-sm text-muted underline underline-offset-4 hover:text-danger" onClick={() => cart.remove(l.sku)}>Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit p-6 lg:sticky lg:top-28" aria-label="Summary">
          <h2 className="font-display text-2xl text-plum">Summary</h2>
          <MinimumProgress units={cart.units} minimum={orderMinimum} />
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal ({cart.units} {cart.units === 1 ? 'piece' : 'pieces'})</dt><dd className="font-semibold">{formatPaise(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Delivery</dt><dd>{formatPaise(deliveryPaise)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatPaise(subtotal + deliveryPaise)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-muted">Pay by UPI or cash on delivery — you choose on the next step.</p>
          {ready ? <Link href="/order" className="btn-primary mt-6 w-full">Order now</Link> : <button className="btn-primary mt-6 w-full" disabled>Order now</button>}
          {!ready && !error && lines.some((l) => l.issue) && <p className="mt-2 text-xs text-danger">Resolve the highlighted items to continue.</p>}
        </aside>
      </div>
    </>
  );
}
