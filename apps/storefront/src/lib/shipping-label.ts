import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { get as blobGet, put as blobPut } from '@vercel/blob';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import { businessContact } from './contact';
import type { OrderSummary } from './order-notify';

/**
 * Printable A4 shipping label / packing slip for an order, with a QR code at the top.
 *
 * There is no order database, so the label link carries the order itself: compact JSON, deflated,
 * base64url-encoded and signed with ORDER_LINK_SECRET (HMAC-SHA256). The PDF is rebuilt from the
 * link on demand; a tampered link is rejected.
 */

// ---------------------------------------------------------------- signed link
type Packed = {
  r: string; t: string; m: 'UPI' | 'COD'; s: number; d: number; T: number; u: number;
  c: { n: string; p: string; e?: string; a: string; ci: string; st: string; pin: string; no?: string };
  l: [string, string, string, number, number, number][];
};

const secret = () => {
  const s = process.env.ORDER_LINK_SECRET?.trim();
  return s && s.length >= 16 ? s : null;
};
const sign = (payload: string, key: string) => createHmac('sha256', key).update(payload).digest('base64url').slice(0, 32);

function pack(o: OrderSummary): { d: string; s: string } | null {
  const key = secret();
  if (!key) return null;
  const packed: Packed = {
    r: o.reference, t: o.placedAt, m: o.paymentMethod, s: o.subtotalPaise, d: o.deliveryPaise, T: o.totalPaise, u: o.units,
    c: { n: o.customer.name, p: o.customer.phone, e: o.customer.email, a: o.customer.address, ci: o.customer.city, st: o.customer.state, pin: o.customer.pincode, no: o.customer.notes },
    l: o.lines.map((l) => [l.sku, l.name, l.variant, l.quantity, l.unitPricePaise, l.lineTotalPaise]),
  };
  const d = deflateRawSync(Buffer.from(JSON.stringify(packed)), { level: 9 }).toString('base64url');
  return { d, s: sign(d, key) };
}

/** Long self-contained label link (fallback when no label store is available). */
export function labelUrl(origin: string, o: OrderSummary): string | null {
  const p = pack(o);
  return p ? `${origin}/api/store/label/${encodeURIComponent(o.reference)}.pdf?d=${p.d}&s=${p.s}` : null;
}

// ---------------------------------------------------------------- short links
// The signed order is saved in a private Vercel Blob store (BLOB_READ_WRITE_TOKEN) under
// labels/<reference>-<random key>.json, so messages can carry a short link: <origin>/o/<id>.
// LABEL_STORE_DIR (a local folder) replaces Blob for local development and tests.
const SHORT_ID = /^ERA-\d{6}-[0-9A-F]{6}-[A-Za-z0-9_-]{10}$/;

async function storeWrite(id: string, body: string) {
  const dir = process.env.LABEL_STORE_DIR;
  if (dir) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${id}.json`), body);
    return;
  }
  await blobPut(`labels/${id}.json`, body, { access: 'private', addRandomSuffix: false, contentType: 'application/json' });
}

async function storeRead(id: string): Promise<string | null> {
  const dir = process.env.LABEL_STORE_DIR;
  if (dir) return readFile(join(dir, `${id}.json`), 'utf8').catch(() => null);
  const res = await blobGet(`labels/${id}.json`, { access: 'private' });
  if (!res || res.statusCode !== 200) return null;
  return new Response(res.stream).text();
}

/** Saves the signed order and returns a short label link, or null if no store is configured or it fails. */
export async function shortLabelUrl(origin: string, o: OrderSummary): Promise<string | null> {
  if (!process.env.LABEL_STORE_DIR && !process.env.BLOB_READ_WRITE_TOKEN) return null;
  const p = pack(o);
  if (!p) return null;
  const id = `${o.reference}-${randomBytes(8).toString('base64url').slice(0, 10)}`;
  try {
    await storeWrite(id, JSON.stringify(p));
    return `${origin}/o/${id}`;
  } catch (e) {
    console.error(`Label store write failed for ${o.reference}: ${(e as Error).message}`);
    return null;
  }
}

export async function readShortLabel(id: string): Promise<OrderSummary | null> {
  if (!SHORT_ID.test(id)) return null;
  try {
    const raw = await storeRead(id);
    if (!raw) return null;
    const { d, s } = JSON.parse(raw) as { d?: string; s?: string };
    return typeof d === 'string' && typeof s === 'string' ? readLabelLink(d, s) : null;
  } catch (e) {
    console.error(`Label store read failed for ${id}: ${(e as Error).message}`);
    return null;
  }
}

export function readLabelLink(d: string, s: string): OrderSummary | null {
  const key = secret();
  if (!key || !/^[A-Za-z0-9_-]{10,20000}$/.test(d) || !/^[A-Za-z0-9_-]{32}$/.test(s)) return null;
  const expected = Buffer.from(sign(d, key));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(inflateRawSync(Buffer.from(d, 'base64url'), { maxOutputLength: 200_000 }).toString('utf8')) as Packed;
    return {
      reference: p.r, placedAt: p.t, paymentMethod: p.m, subtotalPaise: p.s, deliveryPaise: p.d, totalPaise: p.T, units: p.u,
      customer: { name: p.c.n, phone: p.c.p, email: p.c.e, address: p.c.a, city: p.c.ci, state: p.c.st, pincode: p.c.pin, notes: p.c.no },
      lines: p.l.map(([sku, name, variant, quantity, unitPricePaise, lineTotalPaise]) => ({ sku, name, variant, quantity, unitPricePaise, lineTotalPaise, url: '' })),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- PDF
const PLUM = rgb(0.208, 0.141, 0.2);
const GOLD = rgb(0.478, 0.357, 0.137);
const GREY = rgb(0.37, 0.33, 0.38);
const LINE = rgb(0.85, 0.82, 0.77);

/** Standard PDF fonts only cover Latin-1 (WinAnsi); map common symbols and replace anything else. */
function clean(text: string): string {
  return text
    .replace(/₹\s?/g, 'Rs. ').replace(/[—–]/g, '-').replace(/×/g, 'x').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?');
}
const rupees = (paise: number) => `Rs. ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of clean(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) { line = next; continue; }
      if (line) out.push(line);
      line = word;
      while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(line.slice(0, cut), size) > width) cut--;
        out.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    out.push(line);
  }
  return out;
}

export async function renderLabelPdf(o: OrderSummary): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Era Wovens order ${o.reference}`);
  pdf.setAuthor('Era Wovens');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 40;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const text = (s: string, x: number, yy: number, size = 10, f = font, color = rgb(0.14, 0.13, 0.14)) =>
    page.drawText(clean(s), { x, y: yy, size, font: f, color });
  const newPageIfNeeded = (need: number) => {
    if (y - need < M + 20) {
      page = pdf.addPage([W, H]);
      y = H - M;
      text(`Order ${o.reference} (continued)`, M, y - 12, 11, bold, PLUM);
      y -= 30;
    }
  };

  // ---- header: QR + order identity
  const qrText = [
    `ERA WOVENS ORDER ${o.reference}`,
    `${o.customer.name} | ${o.customer.phone}`,
    `PIN ${o.customer.pincode} | ${o.units} pcs | ${rupees(o.totalPaise)}`,
    o.paymentMethod === 'COD' ? `CASH ON DELIVERY - collect ${rupees(o.totalPaise)}` : 'PAID BY UPI - verify before dispatch',
  ].join('\n');
  const qrPng = await QRCode.toBuffer(clean(qrText), { type: 'png', width: 360, margin: 1, errorCorrectionLevel: 'M' });
  const qr = await pdf.embedPng(qrPng);
  const qrSize = 132;
  page.drawImage(qr, { x: M, y: y - qrSize, width: qrSize, height: qrSize });

  const hx = M + qrSize + 20;
  text('ERA WOVENS', hx, y - 18, 20, bold, PLUM);
  text('Order', hx, y - 42, 10, font, GREY);
  text(o.reference, hx, y - 62, 20, bold);
  const placed = new Date(o.placedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  text(`Placed ${placed} IST  |  ${o.units} sarees`, hx, y - 80, 10, font, GREY);

  const payLabel = o.paymentMethod === 'COD' ? `CASH ON DELIVERY - COLLECT ${rupees(o.totalPaise)}` : `UPI - ${rupees(o.totalPaise)} - CHECK PAYMENT RECEIVED`;
  const payW = bold.widthOfTextAtSize(clean(payLabel), 11) + 20;
  page.drawRectangle({ x: hx, y: y - 118, width: Math.min(payW, W - M - hx), height: 24, color: o.paymentMethod === 'COD' ? rgb(0.98, 0.93, 0.85) : rgb(0.9, 0.96, 0.92), borderColor: o.paymentMethod === 'COD' ? GOLD : rgb(0.18, 0.42, 0.31), borderWidth: 1.2 });
  text(payLabel, hx + 10, y - 110, 11, bold);
  y -= qrSize + 22;

  // ---- ship to
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: LINE });
  y -= 22;
  text('SHIP TO', M, y, 10, bold, GOLD);
  y -= 22;
  text(o.customer.name, M, y, 16, bold);
  y -= 20;
  const addr = `${o.customer.address}\n${o.customer.city}, ${o.customer.state} - ${o.customer.pincode}`;
  for (const line of wrap(addr, font, 13, W - 2 * M)) { text(line, M, y, 13); y -= 17; }
  y -= 2;
  text(`Phone: +91 ${o.customer.phone}`, M, y, 13, bold); y -= 17;
  if (o.customer.email) { text(`Email: ${o.customer.email}`, M, y, 11, font, GREY); y -= 15; }

  // ---- from
  const biz = businessContact();
  const from = [biz.name, biz.address, biz.whatsappDisplay ? `Phone: ${biz.whatsappDisplay}` : null].filter(Boolean).join('  |  ');
  y -= 8;
  text('FROM', M, y, 9, bold, GOLD);
  for (const line of wrap(from, font, 10, W - 2 * M - 40)) { text(line, M + 40, y, 10, font, GREY); y -= 13; }
  y -= 10;

  // ---- items
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: LINE });
  y -= 20;
  const cols = { n: M, name: M + 22, code: M + 300, qty: M + 380, rate: M + 420, amt: W - M };
  const header = () => {
    text('#', cols.n, y, 9, bold, GREY); text('SAREE', cols.name, y, 9, bold, GREY); text('CODE', cols.code, y, 9, bold, GREY);
    text('QTY', cols.qty, y, 9, bold, GREY); text('RATE', cols.rate, y, 9, bold, GREY);
    const a = 'AMOUNT'; text(a, cols.amt - bold.widthOfTextAtSize(a, 9), y, 9, bold, GREY);
    y -= 14;
  };
  header();
  o.lines.forEach((l, i) => {
    const nameLines = wrap(`${l.name}${l.variant ? ` (${l.variant})` : ''}`, font, 10, cols.code - cols.name - 10);
    newPageIfNeeded(nameLines.length * 13 + 8);
    text(String(i + 1), cols.n, y, 10);
    nameLines.forEach((nl, k) => text(nl, cols.name, y - k * 13, 10));
    text(l.sku, cols.code, y, 10);
    text(String(l.quantity), cols.qty, y, 10, bold);
    text(rupees(l.unitPricePaise), cols.rate, y, 10);
    const amt = rupees(l.lineTotalPaise); text(amt, cols.amt - font.widthOfTextAtSize(clean(amt), 10), y, 10);
    y -= nameLines.length * 13 + 6;
    page.drawLine({ start: { x: M, y: y + 2 }, end: { x: W - M, y: y + 2 }, thickness: 0.5, color: LINE });
    y -= 8;
  });

  // ---- totals
  newPageIfNeeded(90);
  const total = (label: string, value: string, f = font, size = 11) => {
    text(label, cols.rate - 60, y, size, f);
    text(value, cols.amt - f.widthOfTextAtSize(clean(value), size), y, size, f);
    y -= size + 7;
  };
  total(`Subtotal (${o.units} sarees)`, rupees(o.subtotalPaise));
  total('Delivery', rupees(o.deliveryPaise));
  total('TOTAL', rupees(o.totalPaise), bold, 14);
  total('Payment', o.paymentMethod === 'COD' ? 'Cash on delivery' : 'UPI');

  // ---- notes
  if (o.customer.notes) {
    const lines = wrap(o.customer.notes, font, 10, W - 2 * M);
    newPageIfNeeded(lines.length * 13 + 30);
    y -= 6;
    text('CUSTOMER NOTES', M, y, 9, bold, GOLD); y -= 15;
    for (const line of lines) { text(line, M, y, 10); y -= 13; }
  }

  pdf.getPages().forEach((p, i, all) => {
    p.drawText(clean(`Era Wovens  |  Order ${o.reference}  |  Page ${i + 1} of ${all.length}`), { x: M, y: 24, size: 8, font, color: GREY });
  });
  return pdf.save();
}
