import { NextResponse, type NextRequest } from 'next/server';
import { readLabelLink, renderLabelPdf } from '@/lib/shipping-label';

/** Printable shipping label PDF, rebuilt from a signed order link (see src/lib/shipping-label.ts). */
export async function GET(req: NextRequest) {
  const d = req.nextUrl.searchParams.get('d') ?? '';
  const s = req.nextUrl.searchParams.get('s') ?? '';
  const order = readLabelLink(d, s);
  if (!order) {
    return new NextResponse('This order label link is invalid or incomplete. Open it again from the order message.', {
      status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const bytes = await renderLabelPdf(order);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${order.reference.replace(/[^A-Z0-9-]/gi, '')}.pdf"`,
      'Cache-Control': 'private, max-age=3600',
      'X-Robots-Tag': 'noindex',
    },
  });
}
