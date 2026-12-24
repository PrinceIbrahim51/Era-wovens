import 'server-only';
import { formatPaise } from './format';

/**
 * Order-now flow: the order is delivered to the owner by email and by a pre-filled WhatsApp chat
 * (wa.me link opened on the customer's device). Server-side configuration (Vercel env vars):
 *   OWNER_EMAIL             where order emails go
 *   OWNER_WHATSAPP_NUMBER   owner's WhatsApp number with country code, digits only (e.g. 919876543210)
 *   OWNER_FORMSUBMIT_ID     optional: the random ID FormSubmit emails after activation, used instead of
 *                           the email address so the address isn't visible in the page
 * Email delivery, simplest first:
 *   - default: FormSubmit (formsubmit.co) — no account or key; the owner clicks "Activate" once in the
 *     first email FormSubmit sends. The customer's browser relays the server-built order to FormSubmit.
 *   - optional: RESEND_API_KEY (+ ORDER_EMAIL_FROM) — if set, the server sends via Resend instead.
 */
export interface PricedLine { sku: string; name: string; variant: string; quantity: number; unitPricePaise: number; lineTotalPaise: number; url: string }
export interface Customer { name: string; phone: string; email?: string; address: string; city: string; state: string; pincode: string; notes?: string }
export interface OrderSummary {
  reference: string; placedAt: string; lines: PricedLine[]; units: number; subtotalPaise: number;
  deliveryPaise: number; totalPaise: number; paymentMethod: 'UPI' | 'COD'; customer: Customer;
  /** Signed link to the printable PDF shipping label, when ORDER_LINK_SECRET is configured. */
  labelUrl?: string | null;
}

export const paymentLabel = (o: OrderSummary) =>
  o.paymentMethod === 'COD' ? `Cash on delivery — collect ${formatPaise(o.totalPaise)}` : `UPI — ${formatPaise(o.totalPaise)}, awaiting payment confirmation`;

export function ownerConfig() {
  const whatsapp = (process.env.OWNER_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
  return {
    email: process.env.OWNER_EMAIL?.trim() || null,
    whatsapp: /^\d{10,15}$/.test(whatsapp) ? whatsapp : null,
    resendKey: process.env.RESEND_API_KEY?.trim() || null,
    formsubmitTarget: process.env.OWNER_FORMSUBMIT_ID?.trim() || process.env.OWNER_EMAIL?.trim() || null,
    from: process.env.ORDER_EMAIL_FROM?.trim() || 'Era Wovens Orders <onboarding@resend.dev>',
  };
}

export function orderText(o: OrderSummary): string {
  const c = o.customer;
  const lines = o.lines.map((l, i) => `${i + 1}. ${l.name}${l.variant ? ` (${l.variant})` : ''} [${l.sku}] × ${l.quantity} @ ${formatPaise(l.unitPricePaise)} = ${formatPaise(l.lineTotalPaise)}`);
  return [
    `🧵 New order ${o.reference} — Era Wovens`,
    '',
    ...lines,
    '',
    `Pieces: ${o.units}`,
    `Subtotal: ${formatPaise(o.subtotalPaise)}`,
    `Delivery: ${formatPaise(o.deliveryPaise)}`,
    `Total: ${formatPaise(o.totalPaise)}`,
    `Payment: ${paymentLabel(o)}`,
    '',
    `Customer: ${c.name}`,
    `Phone: ${c.phone}`,
    ...(c.email ? [`Email: ${c.email}`] : []),
    `Address: ${c.address}, ${c.city}, ${c.state} ${c.pincode}`,
    ...(c.notes ? ['', `Notes: ${c.notes}`] : []),
    ...(o.labelUrl ? ['', '📄 Please find the order PDF invoice:', o.labelUrl] : []),
  ].join('\n');
}

export function whatsappUrl(number: string, text: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

function orderHtml(o: OrderSummary): string {
  const c = o.customer;
  const rows = o.lines.map((l) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee"><a href="${esc(l.url)}">${esc(l.name)}</a>${l.variant ? `<br><small>${esc(l.variant)}</small>` : ''}<br><small style="color:#777">SKU ${esc(l.sku)}</small></td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center">${l.quantity}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right">${esc(formatPaise(l.unitPricePaise))}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right">${esc(formatPaise(l.lineTotalPaise))}</td></tr>`).join('');
  return `<div style="font-family:Arial,sans-serif;color:#242124;max-width:640px">
<h2 style="color:#352433;margin:0 0 4px">New order ${esc(o.reference)}</h2>
${o.labelUrl ? `<p><a href="${esc(o.labelUrl)}" style="display:inline-block;background:#352433;color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none">📄 Please find the order PDF invoice</a></p>` : ''}
<p style="color:#777;margin:0 0 16px">Placed ${esc(new Date(o.placedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} IST via the Era Wovens website</p>
<table style="border-collapse:collapse;width:100%;font-size:14px"><thead><tr style="background:#f8f5ef"><th style="text-align:left;padding:6px 8px">Saree</th><th style="padding:6px 8px">Qty</th><th style="text-align:right;padding:6px 8px">Price</th><th style="text-align:right;padding:6px 8px">Total</th></tr></thead><tbody>${rows}</tbody></table>
<p style="font-size:15px">${o.units} pieces · Subtotal ${esc(formatPaise(o.subtotalPaise))} · Delivery ${esc(formatPaise(o.deliveryPaise))}<br><strong>Total ${esc(formatPaise(o.totalPaise))}</strong><br>Payment: <strong>${esc(paymentLabel(o))}</strong></p>
<h3 style="color:#352433;margin-bottom:4px">Customer</h3>
<p style="margin-top:0">${esc(c.name)}<br>📞 <a href="tel:+91${esc(c.phone)}">${esc(c.phone)}</a> · <a href="https://wa.me/91${esc(c.phone)}">WhatsApp</a>${c.email ? `<br>✉️ <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}<br>${esc(c.address)}, ${esc(c.city)}, ${esc(c.state)} ${esc(c.pincode)}</p>
${c.notes ? `<h3 style="color:#352433;margin-bottom:4px">Notes</h3><p style="margin-top:0;white-space:pre-wrap">${esc(c.notes)}</p>` : ''}
</div>`;
}

export type EmailStatus = 'sent' | 'not_configured' | 'failed' | 'relay';

/**
 * Sends the FormSubmit email from our server, so the customer's network (some Indian mobile networks
 * can't resolve formsubmit.co) doesn't matter. FormSubmit identifies the form by the page it came from,
 * so the order page is given as Referer/Origin.
 */
export async function formsubmitFromServer(relay: NonNullable<ReturnType<typeof formsubmitRelay>>, origin: string): Promise<'sent' | 'failed'> {
  try {
    const res = await fetch(relay.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: `${origin}/order`, Origin: origin },
      body: JSON.stringify(relay.fields),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as { success?: string | boolean; message?: string };
    if (res.ok && String(body.success) === 'true') return 'sent';
    console.warn(`FormSubmit (server) did not accept the order email: HTTP ${res.status} ${String(body.message ?? '').slice(0, 160)}`);
    return 'failed';
  } catch (e) {
    console.warn(`FormSubmit (server) request failed: ${(e as Error).message}`);
    return 'failed';
  }
}

/** FormSubmit request that sends the order email (from our server first; the customer's browser is the fallback). */
export function formsubmitRelay(o: OrderSummary) {
  const target = ownerConfig().formsubmitTarget;
  if (!target) return null;
  const c = o.customer;
  return {
    // FORMSUBMIT_BASE_URL exists only so tests can point at a local stub.
    endpoint: `${process.env.FORMSUBMIT_BASE_URL || 'https://formsubmit.co'}/ajax/${encodeURIComponent(target)}`,
    fields: {
      _subject: `New order ${o.reference} — ${o.units} sarees, ${formatPaise(o.totalPaise)} — ${o.paymentMethod === 'COD' ? 'Cash on delivery' : 'UPI'} — ${c.name}`,
      _template: 'table',
      _captcha: 'false',
      ...(c.email ? { _replyto: c.email } : {}),
      'Order reference': o.reference,
      ...(o.labelUrl ? { 'Order PDF invoice': o.labelUrl } : {}),
      Sarees: o.lines.map((l, i) => `${i + 1}. ${l.name}${l.variant ? ` (${l.variant})` : ''} [${l.sku}] × ${l.quantity} @ ${formatPaise(l.unitPricePaise)} = ${formatPaise(l.lineTotalPaise)}`).join('\n'),
      'Total pieces': String(o.units),
      Subtotal: formatPaise(o.subtotalPaise),
      Delivery: formatPaise(o.deliveryPaise),
      Total: formatPaise(o.totalPaise),
      'Payment method': paymentLabel(o),
      'Customer name': c.name,
      'Phone / WhatsApp': c.phone,
      'Customer email': c.email ?? '—',
      'Delivery address': `${c.address}, ${c.city}, ${c.state} ${c.pincode}`,
      Notes: c.notes ?? '—',
      'Placed at': new Date(o.placedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
    },
  };
}

export async function emailOwner(o: OrderSummary): Promise<EmailStatus> {
  const cfg = ownerConfig();
  if (!cfg.email || !cfg.resendKey) return 'not_configured';
  try {
    const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: cfg.from,
        to: [cfg.email],
        ...(o.customer.email ? { reply_to: o.customer.email } : {}),
        subject: `New order ${o.reference} — ${o.units} pcs, ${formatPaise(o.totalPaise)} ${o.paymentMethod} — ${o.customer.name}`,
        text: orderText(o),
        html: orderHtml(o),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`Order email for ${o.reference} failed: HTTP ${res.status}`);
      return 'failed';
    }
    return 'sent';
  } catch (e) {
    console.error(`Order email for ${o.reference} failed: ${(e as Error).message}`);
    return 'failed';
  }
}
