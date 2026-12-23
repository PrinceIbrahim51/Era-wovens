import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Prose } from '@/components/Prose';
import { orderMinimumUnits } from '@/lib/static-catalog';
import logo from '../../../public/brand/era-wovens-badge.png';

export const metadata: Metadata = { title: 'About us' };

export default function About() {
  const min = orderMinimumUnits();
  return (
    <>
      <div className="container-x mt-12 flex justify-center"><Image src={logo} alt="Era Wovens — Made for last" width={220} height={220} className="drop-shadow-[0_12px_40px_rgb(197_164_109/0.45)]" /></div>
      <Prose eyebrow="About us" title="Sarees for teams and occasions">
        <p>Era Wovens supplies sarees in bulk for staff uniforms, functions, daily wear and gifting — lightweight, easy to drape and easy to care for.</p>
        <p>Ordering is simple: choose your designs{min > 1 ? ` (from ${min} sarees, mixing any designs and colours)` : ''}, tap “Order now”, and pay by UPI or cash on delivery. Every order comes straight to us, and we keep you updated on WhatsApp until your sarees arrive.</p>
        <p><Link href="/collections/all">Browse the range</Link> or <Link href="/contact">get in touch</Link>.</p>
      </Prose>
    </>
  );
}
