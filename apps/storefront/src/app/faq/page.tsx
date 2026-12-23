import type { Metadata } from 'next';
import { Prose } from '@/components/Prose';

export const metadata: Metadata = { title: 'FAQ' };

// LEGACY (disabled 2026-12-23): FAQ for the online checkout / COD / Razorpay test flow.
// const QA: [string, string][] = [
//   ['How do bulk orders work?', 'Add any bulk-eligible styles to your bulk bag. Once you have at least 10 pieces in total (mixing styles and colours is fine), you can check out. Bulk and regular bags are kept separate.'],
//   ['Is cash on delivery available?', 'COD is offered on retail orders up to ₹25,000 for eligible PIN codes, with a ₹49 COD fee. Bulk orders are paid online. Eligibility is shown at checkout.'],
//   ['Are online payments real in this store?', 'Not yet. This preview uses Razorpay Test Mode, so no real money moves. Use Razorpay’s published test UPI IDs or cards.'],
//   ['Do prices include tax?', 'Yes. All prices include GST, and the GST amount is shown in your order summary.'],
//   ['What does the artwork show?', 'Product images in this preview are original illustrations generated from each saree’s motif and colourway. Photography will replace them before launch.'],
//   ['Can I change or cancel my order?', 'Contact us as soon as possible with your order number. Orders that have not yet shipped can usually be cancelled.'],
// ];
const QA: [string, string][] = [
  ['How do I place an order?', 'Add sarees to your bag, tap “Order now”, enter your delivery details and choose UPI or cash on delivery. Your order reaches us instantly by email and WhatsApp.'],
  ['Is there a minimum order?', 'Yes — 10 sarees per order. You can mix any designs and colours.'],
  ['What will I pay in total?', 'The price per saree × quantity, plus a flat ₹50 delivery charge per order. You see the total before you place the order.'],
  ['How do I pay?', 'Pay online with any UPI app (Google Pay, PhonePe, Paytm…) — the amount is filled in for you — or pay in cash when your sarees arrive. If you pay by UPI, tap “I’ve paid — send on WhatsApp” so we can dispatch quickly.'],
  ['When will my order arrive?', 'Ready-stock designs are dispatched within 2–5 business days; designs made to order within about 20 days. We share tracking details on WhatsApp.'],
  ['Can I change or cancel my order?', 'Yes, before it is dispatched — message us on WhatsApp with your order reference (it starts with ERA-).'],
  ['What if something arrives damaged?', 'Message us within 48 hours of delivery with photos and we’ll replace or refund it. See our Returns & Refunds policy.'],
];

export default function Faq() {
  return (
    <Prose eyebrow="Help" title="Frequently asked questions">
      <div className="divide-y divide-line border-y border-line">
        {QA.map(([q, a]) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{q}<span aria-hidden className="text-xl text-gold-deep transition group-open:rotate-45">+</span></summary>
            <p className="mt-3 text-muted">{a}</p>
          </details>
        ))}
      </div>
    </Prose>
  );
}
