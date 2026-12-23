import Link from 'next/link';
import { Logo } from './Logo';

const cols: [string, [string, string][]][] = [
  ['Shop', [['/collections/all', 'All sarees'], ['/bulk-orders', 'Bulk orders'], ['/cart', 'My bag'], ['/wishlist', 'Wishlist']]],
  ['Help', [['/faq', 'FAQ'], ['/policies/shipping', 'Shipping'], ['/policies/returns', 'Returns & refunds'], ['/contact', 'Contact us'], ['/about', 'About us']]],
  ['Legal', [['/policies/terms', 'Terms of Service'], ['/policies/privacy', 'Privacy Policy'], ['/policies/security', 'Security']]],
];

export function Footer() {
  return (
    <footer className="mt-24 bg-plum text-ivory/85">
      <div className="container-x grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo tone="light" size={96} />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-ivory/75">
            Sarees for staff uniforms, functions, daily wear and gifting. Pay by UPI or cash on delivery.
          </p>
        </div>
        {cols.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <p className="font-display text-xl text-gold">{title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {links.map(([href, label]) => (
                <li key={href}><Link href={href} className="hover:text-ivory hover:underline underline-offset-4">{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-ivory/10">
        <p className="container-x py-6 text-xs text-ivory/60">© {new Date().getFullYear()} Era Wovens. All prices in Indian Rupees.</p>
      </div>
    </footer>
  );
}
