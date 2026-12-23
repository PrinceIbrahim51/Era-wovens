import 'server-only';
import QRCode from 'qrcode';

/**
 * Order-now store settings (Vercel environment variables):
 *   DELIVERY_CHARGE_RUPEES  flat delivery charge per order, default 50
 *   OWNER_UPI_ID            UPI ID that receives online payments (e.g. erawovens@okaxis). Online payment
 *                           is offered only when this is set.
 *   OWNER_UPI_NAME          payee name shown in the UPI app, default "Era Wovens"
 */
export type PaymentMethod = 'UPI' | 'COD';

export function deliveryChargePaise(): number {
  const raw = process.env.DELIVERY_CHARGE_RUPEES?.trim();
  const rupees = raw === undefined || raw === '' ? 50 : Number(raw);
  return Number.isFinite(rupees) && rupees >= 0 && rupees <= 10_000 ? Math.round(rupees * 100) : 5000;
}

export function upiConfig() {
  const vpa = process.env.OWNER_UPI_ID?.trim() ?? '';
  if (!/^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,63}$/.test(vpa)) return null;
  const name = (process.env.OWNER_UPI_NAME?.trim() || 'Era Wovens').replace(/[^\p{L}\p{N} .&'-]/gu, '').slice(0, 50) || 'Era Wovens';
  return { vpa, name };
}

export const paymentMethods = (): PaymentMethod[] => (upiConfig() ? ['UPI', 'COD'] : ['COD']);

/** UPI payment intent for the exact order amount, plus app-specific links (iPhone) and a QR code. */
export async function upiPayment(totalPaise: number, reference: string) {
  const cfg = upiConfig();
  if (!cfg) return null;
  // Percent-encode values, but keep the "@" of the UPI ID literal: several UPI apps reject "%40".
  const enc = (v: string) => encodeURIComponent(v).replace(/%40/g, '@');
  const q = Object.entries({
    pa: cfg.vpa,
    pn: cfg.name,
    am: (totalPaise / 100).toFixed(2),
    cu: 'INR',
    tn: `Era Wovens order ${reference}`,
    tr: reference,
  }).map(([k, v]) => `${k}=${enc(v)}`).join('&');
  const link = `upi://pay?${q}`;
  const qrSvg = await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  return {
    vpa: cfg.vpa,
    payee: cfg.name,
    amountPaise: totalPaise,
    link,
    apps: {
      gpay: `tez://upi/pay?${q}`,
      phonepe: `phonepe://pay?${q}`,
      paytm: `paytmmp://pay?${q}`,
    },
    qr: `data:image/svg+xml;base64,${Buffer.from(qrSvg).toString('base64')}`,
  };
}
