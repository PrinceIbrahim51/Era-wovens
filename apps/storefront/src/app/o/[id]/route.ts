import { NextResponse, type NextRequest } from 'next/server';
import { readShortLabel, renderLabelPdf } from '@/lib/shipping-label';

/** Short order-PDF link from order messages: /o/<reference>-<key>. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const order = await readShortLabel((await params).id);
  if (!order) {
    return new NextResponse('This order PDF link is invalid or has expired.', {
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
