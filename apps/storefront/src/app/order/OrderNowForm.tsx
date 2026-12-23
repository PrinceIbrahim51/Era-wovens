'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { lineIssue, MinimumProgress, useStoreItems } from '@/app/cart/CartView';
import { useLocalCart } from '@/components/Providers';
import { formatPaise } from '@/lib/format';
import { OrderResult, type OrderResultData } from './OrderResult';

const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

type Form = { name: string; phone: string; email: string; address: string; city: string; state: string; pincode: string; notes: string };
const EMPTY: Form = { name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '', notes: '' };
type Result = OrderResultData;
type Relay = { endpoint: string; fields: Record<string, string> } | null;

/** Emails the order to the owner through FormSubmit (no account needed; activated once by the owner). */
async function relayEmail(relay: Relay): Promise<'sent' | 'failed'> {
  if (!relay || !/^https:\/\/formsubmit\.co\/ajax\//.test(relay.endpoint)) return 'failed';
  try {
    const res = await fetch(relay.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(relay.fields),
    });
    const body = (await res.json().catch(() => ({}))) as { success?: string | boolean };
    return res.ok && String(body.success) === 'true' ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
const RESULT_KEY = 'erawovens.lastOrder';

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().length < 2) e.name = 'Enter your full name.';
  if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Enter a 10-digit Indian mobile number.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (f.address.trim().length < 5) e.address = 'Enter your delivery address.';
  if (f.city.trim().length < 2) e.city = 'Enter your city.';
  if (!STATES.includes(f.state)) e.state = 'Choose your state.';
  if (!/^[1-9]\d{5}$/.test(f.pincode)) e.pincode = 'Enter a valid 6-digit PIN code.';
  return e;
}

export function OrderNowForm() {
  const cart = useLocalCart();
  const { items, error: priceError, orderMinimum, deliveryPaise, paymentMethods } = useStoreItems(cart.items.map((i) => i.sku));
  const [payment, setPayment] = useState<'UPI' | 'COD' | ''>('');
  useEffect(() => { setPayment((p) => (p && paymentMethods.includes(p) ? p : paymentMethods.length === 1 ? paymentMethods[0]! : p)); }, [paymentMethods]);
  const [form, setForm] = useState<Form>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof Form, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(RESULT_KEY);
      if (saved) setResult(JSON.parse(saved) as Result);
    } catch { /* ignore */ }
  }, []);

  const errors = { ...validate(form), ...serverErrors };
  const show = (k: keyof Form) => (touched[k] || serverErrors[k] ? errors[k] : undefined);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    let v = e.target.value;
    if (k === 'phone') v = v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').slice(0, 10);
    if (k === 'pincode') v = v.replace(/\D/g, '').slice(0, 6);
    setForm((f) => ({ ...f, [k]: v }));
    setServerErrors((s) => ({ ...s, [k]: undefined }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    if (Object.keys(validate(form)).length) {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    if (!payment) {
      setBanner('Choose how you would like to pay.');
      document.getElementById('payment-methods')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/store/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.items.map((i) => ({ sku: i.sku, quantity: i.quantity })),
          customer: { ...form, name: form.name.trim(), email: form.email.trim(), address: form.address.trim(), city: form.city.trim(), notes: form.notes.trim() },
          paymentMethod: payment,
          website: honeypot.current?.value ?? '',
        }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        if (body.code === 'VALIDATION_FAILED' && body.fields) setServerErrors(body.fields as Partial<Record<keyof Form, string>>);
        setBanner(typeof body.detail === 'string' ? body.detail : 'We couldn’t place your order. Please try again.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const r = body as unknown as Result & { emailRelay?: Relay };
      // COD: open WhatsApp straight away. Then relay the order email (both methods).
      if (r.whatsappUrl) window.open(r.whatsappUrl, '_blank', 'noopener');
      if (r.emailStatus === 'relay') r.emailStatus = await relayEmail(r.emailRelay ?? null);
      delete r.emailRelay;
      setResult(r);
      try { sessionStorage.setItem(RESULT_KEY, JSON.stringify(r)); } catch { /* ignore */ }
      cart.clear();
      window.scrollTo({ top: 0 });
      // UPI on a phone: hand over to the UPI app chooser with the amount pre-filled.
      if (r.paymentMethod === 'UPI' && r.upi && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        window.location.href = r.upi.link;
      }
    } catch {
      setBanner('You appear to be offline. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return <OrderResult r={result} onDone={() => { try { sessionStorage.removeItem(RESULT_KEY); } catch { /* ignore */ } }} />;
  }

  if (cart.ready && cart.items.length === 0) {
    return (
      <div className="card mx-auto max-w-xl px-8 py-16 text-center">
        <h1 className="font-display text-4xl text-plum">Your bag is empty</h1>
        <p className="mt-3 text-muted">Add sarees to your bag first.</p>
        <Link href="/collections/all" className="btn-primary mt-8">Browse sarees</Link>
      </div>
    );
  }

  const lines = cart.items.map((i) => ({ ...i, item: items?.[i.sku], issue: items ? lineIssue(items[i.sku], i.quantity) : null }));
  const subtotal = lines.reduce((n, l) => n + (l.item ? l.item.unitPricePaise * l.quantity : 0), 0);
  const belowMinimum = cart.units < orderMinimum;
  const total = subtotal + deliveryPaise;
  const blocked = !!priceError || lines.some((l) => l.issue) || belowMinimum;

  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, optional = false) => (
    <div>
      <label htmlFor={`o-${k}`} className="label">{label}{optional ? <span className="font-normal text-muted"> (optional)</span> : null}</label>
      <input id={`o-${k}`} value={form[k]} onChange={set(k)} onBlur={() => setTouched((t) => ({ ...t, [k]: true }))}
        aria-invalid={!!show(k)} aria-describedby={show(k) ? `oe-${k}` : undefined} className="field" required={!optional} {...props} />
      {show(k) && <p id={`oe-${k}`} className="mt-1.5 text-sm text-danger">{show(k)}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-12 lg:grid-cols-[1fr_24rem]">
      <div>
        <p className="eyebrow">Order now</p>
        <h1 className="mt-2 font-display text-5xl text-plum">Where should we deliver?</h1>
        <p className="mt-3 max-w-xl text-muted">Enter your delivery details and choose UPI or cash on delivery. Your order goes straight to Era Wovens by email and WhatsApp.</p>
        {banner && <div role="alert" className="mt-6 rounded-xl border border-danger/30 bg-white px-5 py-4 text-sm text-danger">{banner}</div>}

        <fieldset className="mt-10">
          <legend className="font-display text-2xl text-plum">Your details</legend>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">{field('name', 'Full name', { autoComplete: 'name', maxLength: 80 })}</div>
            {field('phone', 'Mobile / WhatsApp number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', placeholder: '10-digit mobile' })}
            {field('email', 'Email', { type: 'email', autoComplete: 'email', maxLength: 254 }, true)}
          </div>
        </fieldset>

        <fieldset className="mt-10">
          <legend className="font-display text-2xl text-plum">Delivery address</legend>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">{field('address', 'House / flat, street and area', { autoComplete: 'street-address', maxLength: 300 })}</div>
            {field('city', 'City', { autoComplete: 'address-level2', maxLength: 60 })}
            <div>
              <label htmlFor="o-state" className="label">State / UT</label>
              <select id="o-state" value={form.state} onChange={set('state')} onBlur={() => setTouched((t) => ({ ...t, state: true }))}
                aria-invalid={!!show('state')} aria-describedby={show('state') ? 'oe-state' : undefined} className="field" autoComplete="address-level1" required>
                <option value="">Select…</option>
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
              {show('state') && <p id="oe-state" className="mt-1.5 text-sm text-danger">{show('state')}</p>}
            </div>
            {field('pincode', 'PIN code', { inputMode: 'numeric', autoComplete: 'postal-code', placeholder: '6 digits' })}
            <div className="sm:col-span-2">
              <label htmlFor="o-notes" className="label">Notes for us <span className="font-normal text-muted">(optional)</span></label>
              <textarea id="o-notes" value={form.notes} onChange={set('notes')} maxLength={500} rows={3} className="field" placeholder="Colour preferences, delivery date, GST number…" />
            </div>
          </div>
          {/* Honeypot for bots: hidden from people and assistive technology. */}
          <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        </fieldset>

        <fieldset id="payment-methods" className="mt-10 scroll-mt-28">
          <legend className="font-display text-2xl text-plum">Payment</legend>
          <div className="mt-5 grid gap-3">
            {paymentMethods.includes('UPI') && (
              <label className={`flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition ${payment === 'UPI' ? 'border-plum bg-white' : 'border-line hover:border-plum/50'}`}>
                <input type="radio" name="payment" value="UPI" checked={payment === 'UPI'} onChange={() => setPayment('UPI')} className="mt-1 accent-[var(--color-plum)]" />
                <span>
                  <span className="font-semibold">Pay online with UPI</span>
                  <span className="mt-1 block text-sm text-muted">Google Pay, PhonePe, Paytm or any UPI app — opens with {formatPaise(total)} filled in.</span>
                </span>
              </label>
            )}
            <label className={`flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition ${payment === 'COD' ? 'border-plum bg-white' : 'border-line hover:border-plum/50'}`}>
              <input type="radio" name="payment" value="COD" checked={payment === 'COD'} onChange={() => setPayment('COD')} className="mt-1 accent-[var(--color-plum)]" />
              <span>
                <span className="font-semibold">Cash on delivery</span>
                <span className="mt-1 block text-sm text-muted">Pay {formatPaise(total)} in cash when your sarees arrive.</span>
              </span>
            </label>
          </div>
        </fieldset>
      </div>

      <aside className="card h-fit p-6 lg:sticky lg:top-28" aria-label="Order summary" aria-busy={!items && !priceError}>
        <h2 className="font-display text-2xl text-plum">Your order</h2>
        {!items && !priceError ? <div className="skeleton mt-4 h-24" /> : (
          <ul className="mt-4 space-y-3 text-sm">
            {lines.map((l) => (
              <li key={l.sku}>
                <div className="flex justify-between gap-3">
                  <span>{l.item?.name ?? l.sku}{l.item?.variant ? <span className="text-muted"> · {l.item.variant}</span> : null} <span className="text-muted">× {l.quantity}</span></span>
                  <span className="shrink-0">{l.item ? formatPaise(l.item.unitPricePaise * l.quantity) : '—'}</span>
                </div>
                {l.issue && <p className="text-xs text-danger">{l.issue}</p>}
              </li>
            ))}
          </ul>
        )}
        <div className="zari-rule my-5" aria-hidden />
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal ({cart.units} pcs)</dt><dd>{formatPaise(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{formatPaise(deliveryPaise)}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatPaise(total)}</dd></div>
        </dl>
        <MinimumProgress units={cart.units} minimum={orderMinimum} />
        {blocked && <p className="mt-4 text-sm text-danger">Please <Link href="/cart" className="underline">review your bag</Link> before ordering.</p>}
        <button type="submit" className="btn-primary mt-6 w-full py-4" disabled={submitting || blocked || !items}>
          {submitting ? 'Placing your order…' : payment === 'UPI' ? `Place order & pay ${formatPaise(total)}` : payment === 'COD' ? 'Place order — cash on delivery' : 'Order now'}
        </button>
        <p className="mt-3 text-center text-xs text-muted">{payment === 'UPI' ? 'Your order is sent to Era Wovens, then your UPI app opens to pay.' : 'Sends your order to Era Wovens by email and opens WhatsApp with it ready to send.'}</p>
      </aside>
    </form>
  );
}
