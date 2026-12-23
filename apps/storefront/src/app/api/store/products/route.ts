import { NextResponse, type NextRequest } from 'next/server';
import { findSku, orderMinimumUnits } from '@/lib/static-catalog';

/** Current name, photo and price for the SKUs in a browser bag. Read-only. */
export function GET(req: NextRequest) {
  const skus = (req.nextUrl.searchParams.get('skus') ?? '').split(',').filter((s) => /^[A-Za-z0-9._-]{1,60}$/.test(s)).slice(0, 50);
  const items = skus.flatMap((code) => {
    const hit = findSku(code);
    if (!hit) return [];
    const { product: p, variant: v } = hit;
    return [{
      sku: v.sku, slug: p.slug, name: p.name, variant: p.variants.length > 1 ? v.colorName : '',
      unitPricePaise: hit.unitPricePaise, minQuantity: hit.minQuantity, available: hit.available,
      image: p.images?.[0] ?? null, motif: p.motif, colorHex: v.colorHex, accentHex: v.accentHex, fabric: p.fabric,
    }];
  });
  return NextResponse.json({ items, orderMinimumUnits: orderMinimumUnits() }, { headers: { 'Cache-Control': 'no-store' } });
}
