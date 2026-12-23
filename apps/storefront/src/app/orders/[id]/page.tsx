// =====================================================================================================
// LEGACY (disabled 2026-12-23) — order detail page (backend order-service)
// Kept for reference at the owner's request; it does not run. The live site now uses the Order-now
// flow (browser bag → /order → email + WhatsApp to the owner). To restore: uncomment this block and
// remove the new implementation below it.
// =====================================================================================================
// import type { Metadata } from 'next';
// import { Suspense } from 'react';
// import { OrderDetail } from './OrderDetail';
//
// export const metadata: Metadata = { title: 'Your order' };
//
// export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
//   const { id } = await params;
//   return (
//     <div className="container-x py-12">
//       <Suspense><OrderDetail id={id} /></Suspense>
//     </div>
//   );
// }
// ===================================================================================================== END LEGACY

import { redirect } from 'next/navigation';

/** Orders are now confirmed with the customer on WhatsApp; there is no online order page. */
export default function OrderPage() {
  redirect('/orders');
}
