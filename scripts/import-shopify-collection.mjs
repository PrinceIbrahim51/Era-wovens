#!/usr/bin/env node
// Imports a Shopify collection export (the products.json a Shopify store serves at
// /collections/<handle>/products.json) into the storefront catalogue, downloading product photos
// into apps/storefront/public/products/. Used for the Rathi Silks bulk-order range, which Era Wovens
// is authorised to resell.
//
// Usage:
//   node scripts/import-shopify-collection.mjs <products.json> [--min 1] [--source https://www.rathisilks.com] [--skip-images] [--max-images 3]
//
// Writes apps/storefront/src/data/catalog.json (the previous file is kept as catalog.previous.json).
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const storefront = join(root, 'apps/storefront');
const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a) && !/^https?:/.test(a));
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
if (!input) {
  console.error('Usage: node scripts/import-shopify-collection.mjs <products.json> [--min N] [--source URL] [--skip-images] [--max-images N]');
  process.exit(1);
}
const defaultMin = Math.max(1, parseInt(flag('min', '1'), 10) || 1);
const source = (flag('source', 'https://www.rathisilks.com') ?? '').replace(/\/$/, '');
const skipImages = args.includes('--skip-images');
const maxImages = Math.max(1, Math.min(6, parseInt(flag('max-images', '3'), 10) || 3));

const data = JSON.parse(readFileSync(input, 'utf8'));
const shopifyProducts = Array.isArray(data) ? data : data.products;
if (!Array.isArray(shopifyProducts) || !shopifyProducts.length) throw new Error('No products found in input');

// ---------------------------------------------------------------- helpers
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const stripHtml = (html) => String(html ?? '')
  .replace(/<\s*(br|\/p|\/li|\/div)\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

// Colour keywords → filter family and swatch colours (used for swatches, filters and drawn fallbacks).
const COLOURS = [
  ['maroon', 'maroon', '#6B1E2A'], ['wine', 'maroon', '#5A1730'], ['red', 'red', '#A8242B'], ['rani', 'pink', '#C2185B'],
  ['magenta', 'pink', '#9C1F5E'], ['pink', 'pink', '#D98095'], ['peach', 'orange', '#E7A887'], ['orange', 'orange', '#D9782B'],
  ['rust', 'orange', '#A9502A'], ['mustard', 'yellow', '#C99A2E'], ['yellow', 'yellow', '#E2B84B'], ['gold', 'gold', '#C5A46D'],
  ['beige', 'ivory', '#D9CDB6'], ['cream', 'ivory', '#EFE4CC'], ['off white', 'ivory', '#F2EAD8'], ['white', 'ivory', '#F5F1E8'],
  ['green', 'green', '#1E6B45'], ['mint', 'green', '#9CC5B0'], ['olive', 'green', '#6E7A3A'], ['teal', 'teal', '#16626B'],
  ['blue', 'blue', '#26408B'], ['navy', 'blue', '#1E2A4A'], ['sky', 'blue', '#7FA7CF'], ['purple', 'purple', '#5C2A6B'],
  ['violet', 'purple', '#6A3D8F'], ['lavender', 'purple', '#B5A1C9'], ['grey', 'grey', '#8A8A8A'], ['gray', 'grey', '#8A8A8A'],
  ['silver', 'grey', '#B8B8B8'], ['black', 'black', '#1F1C1D'], ['brown', 'brown', '#6B4A33'], ['coffee', 'brown', '#5A3E2B'],
];
const colourOf = (text) => {
  const t = ` ${String(text).toLowerCase()} `;
  return COLOURS.find(([k]) => t.includes(` ${k} `) || t.includes(` ${k}-`) || t.includes(`-${k} `)) ?? null;
};
const FABRICS = ['Kanjivaram', 'Kanchipuram', 'Banarasi', 'Organza', 'Tissue', 'Linen', 'Chanderi', 'Georgette', 'Chiffon', 'Crepe', 'Satin', 'Tussar', 'Cotton', 'Silk'];
const fabricOf = (text) => {
  const stated = /fabric\s*:\s*([A-Za-z][A-Za-z \-]{1,30}?)(?=\s*(?:\.|,|\n|$|wholesale|saree))/i.exec(text);
  if (stated) return stated[1].trim().replace(/\b\w/g, (c) => c.toUpperCase());
  const hit = FABRICS.find((f) => new RegExp(`\\b${f}\\b`, 'i').test(text));
  if (!hit) return 'Saree';
  if (hit === 'Kanjivaram' || hit === 'Kanchipuram') return 'Kanjivaram Silk';
  if (hit === 'Banarasi') return 'Banarasi';
  return hit;
};
const OCCASIONS = [['uniform', 'Uniforms & daily wear'], ['wedding', 'Wedding'], ['bridal', 'Wedding'], ['festive', 'Festive'], ['party', 'Party wear'], ['office', 'Office'], ['casual', 'Everyday']];
const occasionOf = (text) => OCCASIONS.find(([k]) => new RegExp(`\\b${k}`, 'i').test(text))?.[1] ?? 'All occasions';
// "Minimum order: 10 sarees per order — mix any designs" is an order-wide minimum, not per design.
const orderMinimumOf = (text) => {
  const m = /minimum order\s*:?\s*(\d{1,3})\s*(?:sarees?|pieces?|pcs)?\s*per order/i.exec(text);
  return m ? parseInt(m[1], 10) : null;
};
const minimumOf = (text) => {
  if (orderMinimumOf(text)) return 1;
  const m = /(?:minimum|min\.?|moq)\s*(?:order\s*)?(?:of\s*|qty\s*|quantity\s*)?[:\-]?\s*(\d{1,3})/i.exec(text);
  return m ? Math.max(1, parseInt(m[1], 10)) : defaultMin;
};

async function download(url, file) {
  const res = await fetch(url, { headers: { 'User-Agent': 'EraWovens-catalogue-import/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const type = res.headers.get('content-type') ?? '';
  if (!/^image\/(jpeg|png|webp|avif)/.test(type)) throw new Error(`Unexpected content-type ${type} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 3_000_000) throw new Error(`Image too large (${buf.length} bytes): ${url}`);
  writeFileSync(file, buf);
  return buf.length;
}

// ---------------------------------------------------------------- import
const collections = new Map();
const products = [];
const usedSlugs = new Set();
const orderMinimums = new Set();
let imageBytes = 0;

for (const sp of shopifyProducts) {
  const variants = (sp.variants ?? []).filter((v) => v && v.price);
  if (!variants.length) continue;
  const title = String(sp.title ?? '').trim();
  const text = [title, sp.product_type, ...(Array.isArray(sp.tags) ? sp.tags : String(sp.tags ?? '').split(',')), stripHtml(sp.body_html)].join(' ');

  let slug = slugify(title || sp.handle).slice(0, 110).replace(/-+$/, '');
  while (usedSlugs.has(slug)) slug = `${slug.slice(0, 104)}-${usedSlugs.size}`;
  usedSlugs.add(slug);

  const rawType = String(sp.product_type ?? '').trim() || 'Sarees';
  const typeName = /s$/i.test(rawType) ? rawType : `${rawType}s`;
  const om = orderMinimumOf(text);
  if (om) orderMinimums.add(om);
  const colSlug = slugify(typeName).slice(0, 70) || 'sarees';
  if (!collections.has(colSlug)) collections.set(colSlug, { slug: colSlug, name: typeName, description: 'Lightweight, easy-care sarees for staff uniforms, functions, daily wear and gifting.', bulk: false });

  const productColour = colourOf(title);
  const mappedVariants = variants.map((v) => {
    const vt = String(v.title ?? '').trim();
    const named = vt && vt.toLowerCase() !== 'default title';
    const colour = colourOf(named ? vt : title) ?? productColour;
    return {
      sku: (/^[A-Za-z0-9._-]{2,60}$/.test(String(v.sku ?? '')) ? String(v.sku) : `RS-${v.id ?? slugify(`${slug}-${vt}`)}`).slice(0, 60),
      color: named ? vt : (colour ? colour[0].replace(/\b\w/g, (c) => c.toUpperCase()) : ''),
      family: colour?.[1] ?? '',
      hex: colour?.[2] ?? (named ? '' : '#7A5B23'),
      accent: '#C5A46D',
      stock: v.available === false ? 0 : 1,
      price: Math.round(parseFloat(v.price) * 100) / 100,
    };
  });
  const minPrice = Math.min(...mappedVariants.map((v) => v.price));

  const images = [];
  if (!skipImages) {
    const dir = join(storefront, 'public/products', slug);
    mkdirSync(dir, { recursive: true });
    for (const [i, img] of (sp.images ?? []).slice(0, maxImages).entries()) {
      if (!img?.src) continue;
      const src = String(img.src).startsWith('//') ? `https:${img.src}` : String(img.src);
      const u = new URL(src);
      if (u.hostname !== 'cdn.shopify.com' && !u.hostname.endsWith('.myshopify.com') && !u.hostname.endsWith('rathisilks.com')) {
        console.warn(`  skip image on unexpected host ${u.hostname}`);
        continue;
      }
      u.searchParams.set('width', '1000');
      const ext = (extname(u.pathname).toLowerCase().match(/^\.(jpe?g|png|webp)$/)?.[0]) ?? '.jpg';
      const file = join(dir, `${i + 1}${ext}`);
      try {
        imageBytes += await download(u.toString(), file);
        images.push(`/products/${slug}/${i + 1}${ext}`);
      } catch (e) {
        console.warn(`  image failed for ${slug}: ${e.message}`);
      }
    }
  }

  products.push({
    slug,
    name: title,
    collection: colSlug,
    fabric: fabricOf(text),
    craft: /handloom/i.test(text) ? 'Handloom' : /hand ?woven/i.test(text) ? 'Handwoven' : 'Woven',
    occasion: occasionOf(text),
    price: minPrice,
    bulkPrice: minPrice,
    motif: 'plain',
    // Drop lines that only make sense on the supplier's own site (e.g. their chat button).
    description: stripHtml(sp.body_html).split('\n').filter((l) => !/chat button|on this page/i.test(l)).join('\n').slice(0, 1500) || `${title}.`,
    variants: mappedVariants,
    images,
    minQuantity: minimumOf(text),
    sourceUrl: sp.handle ? `${source}/products/${sp.handle}` : undefined,
  });
  console.log(`✓ ${title} — ₹${minPrice}${mappedVariants.length > 1 ? ` (${mappedVariants.length} options)` : ''}, ${images.length} photo(s)`);
}

const out = join(storefront, 'src/data/catalog.json');
if (existsSync(out)) copyFileSync(out, join(storefront, 'src/data/catalog.previous.json'));
const orderMinimumUnits = orderMinimums.size ? Math.max(...orderMinimums) : undefined;
function orderMinimumUnitsHint() {
  return orderMinimumUnits
    ? `Our full bulk-order range. Minimum ${orderMinimumUnits} sarees per order — mix any designs and colours.`
    : 'Our full bulk-order range. Mix styles in one order; minimums are shown on each saree.';
}
const catalogue = {
  ...(orderMinimumUnits ? { orderMinimumUnits } : {}),
  _note: `Imported from a Shopify collection export on ${new Date().toISOString().slice(0, 10)} (source: ${source}). Era Wovens is authorised to resell these products. Re-run scripts/import-shopify-collection.mjs to refresh.`,
  collections: [...collections.values(), { slug: 'bulk-orders', name: 'Bulk Orders', description: orderMinimumUnitsHint(), bulk: true }],
  products,
};
writeFileSync(out, JSON.stringify(catalogue, null, 2) + '\n');
if (orderMinimumUnits) console.log(`Order-wide minimum: ${orderMinimumUnits} pieces (designs can be mixed)`);
console.log(`\nWrote ${products.length} products in ${collections.size} collection(s) to ${out}${skipImages ? '' : `; ${(imageBytes / 1e6).toFixed(1)} MB of photos`}`);
