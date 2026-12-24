import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ContactDetails } from '@/components/ContactDetails';
import { Prose } from '@/components/Prose';
import { formatPaise } from '@/lib/format';
import { orderMinimumUnits } from '@/lib/static-catalog';
import { deliveryChargePaise } from '@/lib/store-settings';

const UPDATED = '23 December 2026';

type Policy = { title: string; body: () => React.ReactNode };

const POLICIES: Record<string, Policy> = {
  terms: {
    title: 'Terms of Service',
    body: () => {
      const min = orderMinimumUnits();
      const delivery = formatPaise(deliveryChargePaise());
      return (<>
        <p>These terms apply when you browse or order from the Era Wovens website. By placing an order you agree to them.</p>

        <h2>Products</h2>
        <p>Photos show the actual designs, but colours can look slightly different on screens and between dye lots. Saree lengths and details are as stated on each product page.</p>

        <h2>Prices and minimum order</h2>
        <ul>
          <li>Prices are in Indian Rupees (₹) per saree.</li>
          {min > 1 && <li>The minimum order is {min} sarees per order. You can mix any designs and colours.</li>}
          <li>A flat delivery charge of {delivery} is added to every order and shown before you place it.</li>
        </ul>

        <h2>Placing an order</h2>
        <p>When you tap “Order now”, your order and delivery details are sent to us by email and WhatsApp. Your order is confirmed when we reply to you. We may decline or cancel an order — for example if a design is out of stock or a price was shown in error — and we will refund anything you have paid for it.</p>

        <h2>Payment</h2>
        <ul>
          <li><strong>UPI:</strong> pay only to the UPI ID shown at checkout, and send us your payment confirmation on WhatsApp. We dispatch after the payment reaches us.</li>
          <li><strong>Cash on delivery:</strong> pay the order total in cash when your parcel arrives. We may decline cash on delivery for an order, or ask for payment in advance after an earlier order was refused at delivery.</li>
        </ul>

        <h2>Delivery, returns and cancellations</h2>
        <p>Delivery times are explained in our <Link href="/policies/shipping">Shipping Policy</Link>; damaged or wrong items and refunds are covered by our <Link href="/policies/returns">Returns &amp; Refunds Policy</Link>. You can cancel an order free of charge until it is dispatched by messaging us on WhatsApp with your order reference.</p>

        <h2>Using this website</h2>
        <p>Please do not misuse the website, place false orders or try to interfere with how it works. Product photos and text belong to their owners and may not be copied for commercial use.</p>

        <h2>Liability</h2>
        <p>We are responsible for supplying the sarees you order as described. To the extent the law allows, our liability for any order is limited to the amount you paid for it. Nothing in these terms limits your rights under Indian consumer protection law.</p>

        <h2>Governing law</h2>
        <p>These terms are governed by the laws of India. We will always try to resolve a problem with you directly first.</p>

        <h2>Changes</h2>
        <p>We may update these terms. The version on this page when you place an order applies to that order.</p>

        <h2>Contact and grievances</h2>
        <ContactDetails withGrievance />
      </>);
    },
  },

  privacy: {
    title: 'Privacy Policy',
    body: () => (<>
      <p>This policy explains what personal information Era Wovens collects when you use this website, why, and the choices you have. We collect only what we need to deliver your order.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Order details you enter:</strong> name, mobile/WhatsApp number, email (optional), delivery address, PIN code and any notes.</li>
        <li><strong>What you order:</strong> the sarees, quantities, totals and your chosen payment method.</li>
        <li><strong>Payment confirmation you send us:</strong> for UPI, the transaction ID (UTR) you choose to share. We never see or ask for your UPI PIN, card or bank login.</li>
        <li><strong>Technical data:</strong> our hosting provider records standard server logs (such as IP address and browser type) to keep the site running and secure.</li>
      </ul>

      <h2>How we use it</h2>
      <p>To confirm, pack and deliver your order, contact you about it, check payments, handle returns and keep the records the law requires. We do not sell your information or use it for advertising.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><strong>Email delivery:</strong> your order is emailed to us through FormSubmit (formsubmit.co).</li>
        <li><strong>WhatsApp:</strong> when you send your order or payment confirmation on WhatsApp, it is handled under WhatsApp’s own privacy policy.</li>
        <li><strong>Hosting and storage:</strong> the website runs on Vercel, which also privately stores the order details behind each order-PDF link.</li>
        <li><strong>Courier partners:</strong> your name, phone and address, to deliver your parcel.</li>
        <li>Authorities, where the law requires it.</li>
      </ul>

      <h2>Shipping labels</h2>
      <p>Each order message includes a private link to a printable order PDF with your name, address, phone and order details, so we can pack and ship your parcel. To keep that link short, the order details are stored in private storage on our hosting provider (Vercel); the link contains a random key, is signed so it can’t be altered, and is only shared between you and us.</p>

      <h2>Stored on your device</h2>
      <p>Your bag and wishlist are saved in your own browser (local storage) so they are still there when you come back. They are not sent to us until you place an order. We do not use advertising or tracking cookies. You can clear them at any time by clearing your browser’s site data.</p>

      <h2>How long we keep it</h2>
      <p>We keep order records for as long as needed to fulfil the order and handle returns, and for the period required by tax and accounting law. After that we delete them.</p>

      <h2>Your rights</h2>
      <p>Under India’s Digital Personal Data Protection Act, 2023, you can ask us to see, correct or delete your personal data, withdraw consent for future use, or raise a grievance. Contact us using the details below and we will respond promptly.</p>

      <h2>Contact</h2>
      <ContactDetails withGrievance />
    </>),
  },

  security: {
    title: 'Security',
    body: () => (<>
      <p>Keeping your order and payment safe matters to us. Here is how this website protects you, and how you can protect yourself.</p>

      <h2>How the website protects you</h2>
      <ul>
        <li>Every page is served over encrypted HTTPS.</li>
        <li>There are no accounts or passwords to steal: you order without signing up.</li>
        <li>No card or bank details are entered on this website. UPI payments happen inside your own UPI app.</li>
        <li>Prices and totals are calculated on our server, so an order can’t be altered to a different price.</li>
        <li>Your bag and wishlist stay in your browser until you choose to place an order.</li>
        <li>The site uses strict browser security settings (including a Content Security Policy) to block malicious scripts.</li>
      </ul>

      <h2>Staying safe when you pay</h2>
      <ul>
        <li>Pay only to the UPI ID shown on our checkout page, and check the name your UPI app shows before you confirm.</li>
        <li><strong>We will never ask for your UPI PIN, OTP, card number or bank password</strong> — not by phone, WhatsApp, SMS or email.</li>
        <li>To <em>receive</em> a refund you never need to enter your PIN or scan a QR code. Ignore anyone who asks you to.</li>
        <li>If you get a message claiming to be Era Wovens that seems wrong, check with us on our official WhatsApp number or email below before you pay.</li>
      </ul>

      <h2>Reporting a problem</h2>
      <p>If you notice anything suspicious about this website or a message in our name, or you believe you have found a security issue, please tell us straight away. We take every report seriously.</p>
      <ContactDetails />
    </>),
  },

  shipping: {
    title: 'Shipping Policy',
    body: () => (<>
      <ul>
        <li><strong>Delivery charge:</strong> a flat {formatPaise(deliveryChargePaise())} per order, anywhere we deliver in India.</li>
        <li><strong>Ready-stock designs</strong> are dispatched within 2–5 business days of your order being confirmed (and, for UPI orders, payment received).</li>
        <li><strong>Designs not in ready stock</strong> are freshly made and dispatched within about 20 days. We tell you on WhatsApp if your order includes any.</li>
        <li>Delivery usually takes a few more days after dispatch, depending on your location. We share dispatch and tracking details on WhatsApp.</li>
        <li>Please make sure your address, PIN code and phone number are correct; the courier will call this number.</li>
      </ul>
      <h2>Questions</h2>
      <ContactDetails />
    </>),
  },

  returns: {
    title: 'Returns & Refunds',
    body: () => (<>
      <h2>Damaged, wrong or missing items</h2>
      <p>If anything arrives damaged, different from what you ordered, or missing, message us on WhatsApp within <strong>48 hours of delivery</strong> with your order reference and photos (an unboxing video helps). We will replace the item or refund it.</p>

      <h2>Other returns</h2>
      <p>Because these are wholesale orders, we can’t accept returns for a change of mind. Small colour differences from the photos, caused by screens and dye lots, are not defects.</p>

      <h2>Cancellations</h2>
      <p>You can cancel free of charge before your order is dispatched — just message us with your order reference.</p>

      <h2>Refunds</h2>
      <ul>
        <li>UPI payments are refunded to the same UPI account.</li>
        <li>Cash-on-delivery orders are refunded by UPI or bank transfer to the details you give us.</li>
        <li>Approved refunds are sent within 7 business days.</li>
      </ul>

      <h2>Contact</h2>
      <ContactDetails />
    </>),
  },
};

export function generateStaticParams() { return Object.keys(POLICIES).map((slug) => ({ slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: POLICIES[(await params).slug]?.title ?? 'Policy' };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = POLICIES[(await params).slug];
  if (!p) notFound();
  return <Prose eyebrow="Policies" title={p.title} updated={UPDATED}>{p.body()}</Prose>;
}
