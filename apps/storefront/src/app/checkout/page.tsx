// =====================================================================================================
// LEGACY (disabled 2026-12-23) — checkout page (rendered the disabled CheckoutForm)
// Kept for reference at the owner's request; it does not run. The live site now uses the Order-now
// flow (browser bag → /order → email + WhatsApp to the owner). To restore: uncomment this block and
// remove the new implementation below it.
// =====================================================================================================
// import type { Metadata } from 'next';
// import { Suspense } from 'react';
// import { CheckoutForm } from './CheckoutForm';
//
// export const metadata: Metadata = { title: 'Checkout' };
//
// export default function CheckoutPage() {
//   return (
//     <div className="container-x py-12">
//       <Suspense><CheckoutForm /></Suspense>
//     </div>
//   );
// }
// ===================================================================================================== END LEGACY

import { redirect } from 'next/navigation';

/** Checkout is replaced by the Order-now page. */
export default function CheckoutPage() {
  redirect('/order');
}
