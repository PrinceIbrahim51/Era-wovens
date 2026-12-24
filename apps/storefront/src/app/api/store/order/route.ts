import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { emailOwner, formsubmitFromServer, formsubmitRelay, orderText, ownerConfig, whatsappUrl, type Customer, type OrderSummary, type PricedLine } from '@/lib/order-notify';
import { findSku, orderMinimumUnits } from '@/lib/static-catalog';
import { labelUrl, shortLabelUrl } from '@/lib/shipping-label';
import { deliveryChargePaise, paymentMethods, upiPayment, type PaymentMethod } from '@/lib/store-settings';

/**
 * Order-now: prices the bag from the server-side catalogue, emails the order to the owner and returns a
 * pre-filled WhatsApp link to the owner's number. No payment is taken here — the owner confirms
 * availability, shipping and payment with the customer directly.
 */
const STATES = new Set(['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal']);

// Best-effort abuse limits per server instance (serverless instances do not share memory):
// at most 5 placed orders and 30 attempts per IP per 10 minutes.
const placed = new Map<string, number[]>();
const attempts = new Map<string, number[]>();
function over(map: Map<string, number[]>, ip: string, limit: number, record: boolean) {
  const now = Date.now();
  const hits = (map.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (record) hits.push(now);
  map.set(ip, hits);
  if (map.size > 5000) map.clear();
  return hits.length > limit;
}

const problem = (status: number, code: string, detail: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ status, code, detail, ...extra }, { status, headers: { 'Cache-Control': 'no-store' } });

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) return problem(403, 'CROSS_SITE', 'Cross-site request blocked.');
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (over(attempts, ip, 30, true) || over(placed, ip, 4, false)) return problem(429, 'RATE_LIMITED', 'Too many orders from this connection. Please wait a few minutes or message us on WhatsApp.');

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 20_000) return problem(413, 'TOO_LARGE', 'Order is too large.');
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return problem(400, 'MALFORMED_REQUEST', 'Request could not be read.');
  }
  if (str(body.website, 200)) return NextResponse.json({ reference: 'ERA-OK' }); // honeypot: silently drop bots

  const cfg = ownerConfig();
  if (!cfg.whatsapp && !cfg.email) {
    return problem(503, 'ORDERING_NOT_CONFIGURED', 'Online ordering is being set up. Please contact us directly for now.');
  }

  // ---- customer
  const c = (body.customer ?? {}) as Record<string, unknown>;
  const customer: Customer = {
    name: str(c.name, 80), phone: str(c.phone, 20).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''),
    email: str(c.email, 254).toLowerCase() || undefined, address: str(c.address, 300), city: str(c.city, 60),
    state: str(c.state, 60), pincode: str(c.pincode, 6), notes: str(c.notes, 500) || undefined,
  };
  const fields: Record<string, string> = {};
  if (customer.name.length < 2) fields.name = 'Enter your full name.';
  if (!/^[6-9]\d{9}$/.test(customer.phone)) fields.phone = 'Enter a 10-digit Indian mobile number.';
  if (customer.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(customer.email)) fields.email = 'Enter a valid email address.';
  if (customer.address.length < 5) fields.address = 'Enter your delivery address.';
  if (customer.city.length < 2) fields.city = 'Enter your city.';
  if (!STATES.has(customer.state)) fields.state = 'Choose your state.';
  if (!/^[1-9]\d{5}$/.test(customer.pincode)) fields.pincode = 'Enter a valid 6-digit PIN code.';
  if (Object.keys(fields).length) return problem(400, 'VALIDATION_FAILED', 'Please check the highlighted fields.', { fields });

  // ---- payment method
  const paymentMethod = str(body.paymentMethod, 10).toUpperCase() as PaymentMethod;
  if (!paymentMethods().includes(paymentMethod)) {
    return problem(422, 'PAYMENT_METHOD_UNAVAILABLE', paymentMethod === 'UPI'
      ? 'Online payment is not available right now. Please choose cash on delivery.'
      : 'Please choose a payment method.');
  }

  // ---- items, priced from the catalogue
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  if (!rawItems.length) return problem(422, 'EMPTY_CART', 'Your bag is empty.');
  const lines: PricedLine[] = [];
  const problems: { sku: string; reason: string }[] = [];
  const base = req.nextUrl.origin;
  for (const it of rawItems as Record<string, unknown>[]) {
    const code = str(it?.sku, 60);
    const qty = Number(it?.quantity);
    const hit = code ? findSku(code) : null;
    if (!hit) { problems.push({ sku: code, reason: 'UNAVAILABLE' }); continue; }
    if (!Number.isInteger(qty) || qty < 1 || qty > 500) { problems.push({ sku: code, reason: 'INVALID_QUANTITY' }); continue; }
    if (!hit.available) { problems.push({ sku: code, reason: 'OUT_OF_STOCK' }); continue; }
    if (qty < hit.minQuantity) { problems.push({ sku: code, reason: `MINIMUM_${hit.minQuantity}` }); continue; }
    const existing = lines.find((l) => l.sku === code);
    if (existing) { problems.push({ sku: code, reason: 'DUPLICATE' }); continue; }
    lines.push({
      sku: code, name: hit.product.name, variant: hit.product.variants.length > 1 ? hit.variant.colorName : '', quantity: qty,
      unitPricePaise: hit.unitPricePaise, lineTotalPaise: hit.unitPricePaise * qty, url: `${base}/products/${hit.product.slug}`,
    });
  }
  if (problems.length) return problem(409, 'CART_INVALID', 'Some items in your bag need attention.', { items: problems });
  const minimum = orderMinimumUnits();
  const totalUnits = lines.reduce((n, l) => n + l.quantity, 0);
  if (totalUnits < minimum) {
    return problem(422, 'ORDER_MINIMUM_NOT_MET', `The minimum order is ${minimum} sarees — you can mix any designs and colours. Your bag has ${totalUnits}.`, { minimum, units: totalUnits });
  }

  const now = new Date();
  const ymd = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).replace(/-/g, '').slice(2);
  const order: OrderSummary = {
    reference: `ERA-${ymd}-${randomBytes(3).toString('hex').toUpperCase()}`,
    placedAt: now.toISOString(),
    lines,
    units: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalPaise: lines.reduce((n, l) => n + l.lineTotalPaise, 0),
    deliveryPaise: deliveryChargePaise(),
    totalPaise: 0,
    paymentMethod,
    customer,
  };
  order.totalPaise = order.subtotalPaise + order.deliveryPaise;
  order.labelUrl = (await shortLabelUrl(base, order)) ?? labelUrl(base, order);

  over(placed, ip, 5, true);
  // Resend (server-side) only if a key is configured; otherwise the browser relays via FormSubmit.
  // Email: Resend if configured; otherwise FormSubmit sent from this server, and only if that fails is the
  // request handed to the customer's browser to try (relay).
  let relay = cfg.resendKey ? null : formsubmitRelay(order);
  let emailStatus: 'sent' | 'failed' | 'relay' | 'not_configured';
  if (cfg.resendKey) emailStatus = await emailOwner(order);
  else if (!relay) emailStatus = 'not_configured';
  else if ((await formsubmitFromServer(relay, base)) === 'sent') { emailStatus = 'sent'; relay = null; }
  else emailStatus = 'relay';
  const text = orderText(order);
  const upi = paymentMethod === 'UPI' ? await upiPayment(order.totalPaise, order.reference) : null;
  console.info(`Order ${order.reference}: ${order.units} pcs, ${paymentMethod}, email=${emailStatus}, whatsapp=${cfg.whatsapp ? 'link' : 'not_configured'}`);
  return NextResponse.json({
    reference: order.reference,
    units: order.units,
    subtotalPaise: order.subtotalPaise,
    deliveryPaise: order.deliveryPaise,
    totalPaise: order.totalPaise,
    paymentMethod,
    emailStatus,
    emailRelay: relay,
    // COD: open WhatsApp straight away. UPI: the customer sends it after paying (with the UTR).
    whatsappUrl: cfg.whatsapp && paymentMethod === 'COD' ? whatsappUrl(cfg.whatsapp, text) : null,
    whatsappNumber: cfg.whatsapp,
    whatsappText: text,
    upi,
  }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
