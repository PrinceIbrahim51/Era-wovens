'use client';
// =====================================================================================================
// LEGACY (disabled 2026-12-23) — add-to-cart via the backend cart-service (/api/v1/cart/items)
// Kept for reference at the owner's request; it does not run. The live site now uses the Order-now
// flow (browser bag → /order → email + WhatsApp to the owner). To restore: uncomment this block and
// remove the new implementation below it.
// =====================================================================================================
// 'use client';
// import { useState } from 'react';
// import { api, ApiError } from '@/lib/api';
// import type { Cart, CartType } from '@/lib/types';
// import { useCartSummary, useOrderingOpen, useToast } from './Providers';
//
// export function useAddToCart() {
//   const toast = useToast();
//   const { refresh } = useCartSummary();
//   const [pending, setPending] = useState(false);
//   const open = useOrderingOpen();
//
//   async function add(sku: string, quantity: number, cartType: CartType = 'REGULAR'): Promise<Cart | null> {
//     setPending(true);
//     try {
//       const cart = await api<Cart>('/api/v1/cart/items', { method: 'POST', json: { sku, quantity, cartType } });
//       refresh();
//       toast({
//         tone: 'success',
//         message: cartType === 'BULK' ? `Added ${quantity} to your bulk order` : 'Added to your bag',
//         action: { label: 'View', href: cartType === 'BULK' ? '/cart?type=bulk' : '/cart' },
//       });
//       return cart;
//     } catch (e) {
//       toast({ tone: 'error', message: e instanceof ApiError ? e.message : 'Could not add to cart.' });
//       return null;
//     } finally {
//       setPending(false);
//     }
//   }
//   return { add, pending, open };
// }
// ===================================================================================================== END LEGACY

import { useState } from 'react';
import { useLocalCart, useToast } from './Providers';

/** Order-now flow: adds to the bag kept in this browser. */
export function useAddToCart() {
  const toast = useToast();
  const cart = useLocalCart();
  const [pending, setPending] = useState(false);

  function add(slug: string, sku: string, quantity: number) {
    setPending(true);
    cart.add(slug, sku, quantity);
    toast({ tone: 'success', message: `Added ${quantity} to your bag`, action: { label: 'View bag', href: '/cart' } });
    setPending(false);
    return true;
  }
  return { add, pending, open: true };
}
