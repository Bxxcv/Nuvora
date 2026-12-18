import { useState } from 'react';

const CATEGORY_ICON: Record<string, { icon: string; tone: string }> = {
  Kopi: { icon: 'bi-cup-hot', tone: 'bg-amber-50 text-amber-600' },
  Minuman: { icon: 'bi-cup-straw', tone: 'bg-sky-50 text-sky-600' },
  Snack: { icon: 'bi-bag', tone: 'bg-rose-50 text-rose-500' },
  'Mie / Makanan': { icon: 'bi-egg-fried', tone: 'bg-orange-50 text-orange-500' },
  Sembako: { icon: 'bi-basket', tone: 'bg-emerald-50 text-emerald-600' },
  'Rumah Tangga': { icon: 'bi-house', tone: 'bg-violet-50 text-violet-500' },
  Lainnya: { icon: 'bi-box-seam', tone: 'bg-blue-50 text-blue-500' },
};

function productCategoryStyle(category?: string | null) {
  return CATEGORY_ICON[category || ''] || CATEGORY_ICON.Lainnya;
}

type Props = {
  src?: string | null;
  alt: string;
  category?: string | null;
  className?: string;
  iconClassName?: string;
};

export default function ProductImage({ src, alt, category, className = '', iconClassName = 'text-[18px]' }: Props) {
  const [broken, setBroken] = useState(false);
  const showIcon = !src || broken;
  const style = productCategoryStyle(category);

  if (showIcon) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex shrink-0 items-center justify-center ring-1 ring-slate-200/80 ${style.tone} ${className}`}
      >
        <i className={`bi ${style.icon} leading-none ${iconClassName}`} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setBroken(true)}
      className={`shrink-0 object-cover ring-1 ring-slate-200/80 ${className}`}
    />
  );
}
