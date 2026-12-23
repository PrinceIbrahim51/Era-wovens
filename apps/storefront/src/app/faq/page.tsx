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
  ['How do I place an order?', 'Add sarees to your bag, tap “Order now” and enter your delivery details. Your order reaches Era Wovens instantly by email, and WhatsApp opens with your order typed out — just press Send.'],
  ['Do I pay on the website?', 'No. Nothing is charged online. We contact you on WhatsApp to confirm availability, delivery charges and how you’d like to pay before anything is dispatched.'],
  ['Is there a minimum quantity?', 'Some bulk styles have a minimum number of pieces; it is shown on the product page and in your bag. You can mix styles in one order.'],
  ['Do prices include tax?', 'The price shown is per piece. Your final total, including any GST and delivery charges, is confirmed with you before you pay.'],
  ['Can I change or cancel my order?', 'Yes — just reply on the same WhatsApp chat with your order reference (it starts with ERA-) before we dispatch.'],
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
