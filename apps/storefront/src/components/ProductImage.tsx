import Image from 'next/image';
import type { Product, Variant } from '@/lib/types';
import { ProductArt, type ArtView } from './ProductArt';

const VIEW_INDEX: Record<ArtView, number> = { drape: 0, pallu: 1, border: 2 };

/** Product photo when the catalogue has one, otherwise the drawn textile illustration. */
export function ProductImage({ product, variant, view = 'drape', uid, className = '', sizes = '(max-width: 768px) 50vw, 25vw', priority = false, title }: {
  product: Pick<Product, 'images' | 'motif' | 'name'>; variant: Pick<Variant, 'colorHex' | 'accentHex' | 'colorName'>; view?: ArtView; uid: string;
  className?: string; sizes?: string; priority?: boolean; title?: string;
}) {
  const images = product.images ?? [];
  if (images.length) {
    const src = images[Math.min(VIEW_INDEX[view], images.length - 1)]!;
    return (
      <div className={`relative overflow-hidden bg-ivory-deep ${className}`}>
        <Image src={src} alt={title ?? `${product.name}${variant.colorName ? ` — ${variant.colorName}` : ''}`} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  return <ProductArt uid={uid} view={view} motif={product.motif} base={variant.colorHex || '#7A5B23'} accent={variant.accentHex || '#C5A46D'} className={className} title={title} />;
}
