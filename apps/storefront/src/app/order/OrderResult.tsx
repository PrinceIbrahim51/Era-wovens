'use client';
import Link from 'next/link';
import { useState } from 'react';
import { WhatsAppIcon } from '@/components/Icons';
import { formatPaise } from '@/lib/format';

export interface UpiPayment {
  vpa: string; payee: string; amountPaise: number; link: string;
  apps: { gpay: string; phonepe: string; paytm: string }; qr: string;
}
export interface OrderResultData {
  reference: string; units: number; subtotalPaise: number; deliveryPaise: number; totalPaise: number;
  paymentMethod: 'UPI' | 'COD';
  emailStatus: 'sent' | 'not_configured' | 'failed' | 'relay';
  whatsappUrl: string | null; whatsappNumber: string | null; whatsappText: string;
  upi: UpiPayment | null;
}

const waLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

function Header({ r, title }: { r: OrderResultData; title: string }) {
  return (
    <div className="rounded-[24px] bg-plum p-8 text-ivory sm:p-10">
      <p className="eyebrow text-gold">Order {r.reference}</p>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">{title}</h1>
      <p className="mt-3 text-ivory/85">
        {r.units} sarees · {formatPaise(r.subtotalPaise)} + {formatPaise(r.deliveryPaise)} delivery = <strong>{formatPaise(r.totalPaise)}</strong>
      </p>
    </div>
  );
}

export function OrderResult({ r, onDone }: { r: OrderResultData; onDone: () => void }) {
  const [utr, setUtr] = useState('');
  const [copied, setCopied] = useState(false);

  if (r.paymentMethod === 'COD' || !r.upi) {
    return (
      <div className="mx-auto max-w-2xl text-center" role="status">
        <Header r={r} title="Thank you!" />
        <p className="mt-6 text-muted">Cash on delivery — please keep <strong className="text-charcoal">{formatPaise(r.totalPaise)}</strong> ready when your sarees arrive.</p>
        {r.whatsappUrl && (
          <div className="card mt-8 p-6">
            <p className="font-semibold">One last step: send it on WhatsApp</p>
            <p className="mt-1 text-sm text-muted">WhatsApp should have opened with your order typed out. If it didn’t, tap below and press <strong>Send</strong>.</p>
            <a href={r.whatsappUrl} target="_blank" rel="noopener noreferrer"
              className="btn mt-5 bg-[#1f7a4d] text-white hover:bg-[#186640]"><WhatsAppIcon width={20} height={20} /> Send order on WhatsApp</a>
          </div>
        )}
        <p className="mt-6 text-sm text-muted">
          {r.emailStatus === 'sent' ? 'We also emailed your order to our team. ' : r.whatsappUrl ? 'Please make sure you tap Send in WhatsApp so we receive your order. ' : ''}
          We’ll confirm your order and delivery date shortly.
        </p>
        <Link href="/collections/all" className="btn-outline mt-8" onClick={onDone}>Continue shopping</Link>
      </div>
    );
  }

  const upi = r.upi;
  const cleanUtr = utr.replace(/\s/g, '');
  const paidText = `${r.whatsappText}\n\n✅ I have paid ${formatPaise(r.totalPaise)} by UPI to ${upi.vpa}.${cleanUtr ? `\nUPI transaction ID (UTR): ${cleanUtr}` : ''}`;

  return (
    <div className="mx-auto max-w-2xl" role="status">
      <div className="text-center"><Header r={r} title="Complete your payment" /></div>

      <section className="card mt-8 p-6 sm:p-8" aria-labelledby="pay-h">
        <h2 id="pay-h" className="font-display text-3xl text-plum">1. Pay {formatPaise(r.totalPaise)} by UPI</h2>
        <p className="mt-1 text-sm text-muted">The amount and order number are filled in for you. Paying to <strong className="text-charcoal">{upi.payee}</strong>.</p>

        <a href={upi.link} className="btn-primary mt-5 w-full py-4 text-base">Pay with any UPI app</a>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <a href={upi.apps.gpay} className="btn-outline px-2 py-2.5">Google Pay</a>
          <a href={upi.apps.phonepe} className="btn-outline px-2 py-2.5">PhonePe</a>
          <a href={upi.apps.paytm} className="btn-outline px-2 py-2.5">Paytm</a>
        </div>

        <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-ivory-deep p-5 sm:flex-row sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- server-generated QR data URL */}
          <img src={upi.qr} alt={`UPI QR code to pay ${formatPaise(r.totalPaise)} to ${upi.payee}`} width={168} height={168} className="rounded-lg bg-white p-2" />
          <div className="text-sm">
            <p className="font-semibold">On a computer or another phone?</p>
            <p className="mt-1 text-muted">Scan this QR with any UPI app, or pay to this UPI ID:</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="rounded-md bg-white px-3 py-1.5 text-charcoal">{upi.vpa}</code>
              <button type="button" className="text-sm font-semibold text-gold-deep underline"
                onClick={() => { navigator.clipboard?.writeText(upi.vpa).then(() => setCopied(true)).catch(() => {}); }}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-muted">Amount: <strong className="text-charcoal">{formatPaise(r.totalPaise)}</strong> · Note: {r.reference}</p>
          </div>
        </div>
      </section>

      <section className="card mt-6 p-6 sm:p-8" aria-labelledby="confirm-h">
        <h2 id="confirm-h" className="font-display text-3xl text-plum">2. Send us your payment confirmation</h2>
        <p className="mt-1 text-sm text-muted">After paying, add the UPI transaction ID (UTR — 12 digits, shown in your UPI app) and send it to us on WhatsApp with your order.</p>
        <label htmlFor="utr" className="label mt-5">UPI transaction ID / UTR <span className="font-normal text-muted">(optional)</span></label>
        <input id="utr" value={utr} onChange={(e) => setUtr(e.target.value.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 30))}
          inputMode="numeric" placeholder="e.g. 412345678901" className="field" />
        {r.whatsappNumber ? (
          <a href={waLink(r.whatsappNumber, paidText)} target="_blank" rel="noopener noreferrer"
            className="btn mt-5 w-full bg-[#1f7a4d] py-4 text-base text-white hover:bg-[#186640]">
            <WhatsAppIcon width={20} height={20} /> I’ve paid — send on WhatsApp
          </a>
        ) : (
          <p className="mt-4 text-sm text-muted">We’ll contact you to confirm your payment.</p>
        )}
        <p className="mt-3 text-xs text-muted">We dispatch once we see your payment. {r.emailStatus === 'sent' ? 'Your order details have already been emailed to our team.' : ''}</p>
      </section>

      <div className="mt-8 text-center"><Link href="/collections/all" className="btn-outline" onClick={onDone}>Continue shopping</Link></div>
    </div>
  );
}
