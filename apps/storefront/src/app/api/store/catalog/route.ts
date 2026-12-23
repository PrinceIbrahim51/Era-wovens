import { NextResponse, type NextRequest } from 'next/server';
import { staticBySlugs } from '@/lib/static-catalog';

/** Product cards for the device-local wishlist (max 50 slugs). */
export function GET(req: NextRequest) {
  const slugs = (req.nextUrl.searchParams.get('slugs') ?? '').split(',').filter((s) => /^[a-z0-9-]{1,160}$/.test(s)).slice(0, 50);
  return NextResponse.json(staticBySlugs(slugs));
}
