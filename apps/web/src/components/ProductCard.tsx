import { Plus } from 'lucide-react';
import ProductImage from './ProductImage';
import { LOW_STOCK_THRESHOLD, clampPercent, persen, rupiah } from '../lib/format';
import type { Product } from '../lib/types';

export default function ProductCard({ product, index, inCart, onAdd }: { product: Product; index: number; inCart: number; onAdd: (p: Product) => boolean | void }) {
  const soldOut = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
  const remainingStock = Math.max(0, product.stock - inCart);
  const discountPct = clampPercent(product.discount_percent);
  const finalPrice = product.price - Math.round((product.price * discountPct) / 100);

  return (
    <button
      type="button"
      onClick={() => onAdd(product)}
      disabled={soldOut}
      style={{ animationDelay: `${Math.min(index * 30, 240)}ms` }}
      className={`animate-fade-up group relative flex flex-col overflow-hidden rounded-xl border bg-white p-2.5 text-left transition-all ${
        soldOut
          ? 'cursor-not-allowed border-slate-200/70 opacity-65'
          : inCart > 0
          ? 'border-blue-500 shadow-sm ring-2 ring-blue-500/15'
          : 'border-slate-200/90 hover:-translate-y-0.5 hover:border-blue-300'
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-100">
        <ProductImage
          src={product.image}
          alt={product.name}
          category={product.category}
          className="aspect-[4/3] h-full w-full rounded-lg ring-0 transition-transform duration-300 group-hover:scale-105"
          iconClassName="text-3xl"
        />

        {discountPct > 0 && (
          <span className="absolute left-2 top-2 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
            -{persen(discountPct)}
          </span>
        )}

        {inCart > 0 && (
          <span className="absolute right-2 top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-600 px-2 text-xs font-extrabold text-white shadow-md">
            {inCart}x
          </span>
        )}

        <span className={`absolute bottom-2 left-2 rounded-lg px-2 py-0.5 text-[10px] font-bold backdrop-blur-xs ${
          soldOut ? 'bg-rose-600/90 text-white' : low ? 'bg-amber-500/95 text-slate-950' : 'bg-slate-950/65 text-white'
        }`}>
          {soldOut ? 'Stok Habis' : `Stok: ${remainingStock} ${product.unit}`}
        </span>
      </div>

      <div className="mt-2.5 flex flex-1 flex-col justify-between px-0.5">
        <div>
          <div className="flex items-center justify-between gap-1">
            <span className="truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{product.category}</span>
            <span className="font-mono-num truncate text-[10px] text-slate-400">{product.sku}</span>
          </div>
          <h3 className="mt-1.5 line-clamp-2 min-h-[34px] text-[13px] font-bold leading-snug text-slate-900">{product.name}</h3>
        </div>

        <div className="mt-2 flex items-center justify-between gap-1 pt-1">
          {discountPct > 0 ? (
            <span className="min-w-0 leading-tight">
              <span className="font-mono-num block truncate text-sm font-extrabold text-rose-600">{rupiah(finalPrice)}</span>
              <span className="font-mono-num block truncate text-[10px] text-slate-400 line-through">{rupiah(product.price)}</span>
            </span>
          ) : (
            <span className="font-mono-num truncate text-sm font-extrabold text-blue-700">{rupiah(product.price)}</span>
          )}
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
            soldOut ? 'bg-slate-100 text-slate-300' : 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white'
          }`}>
            <Plus className="h-4 w-4" />
          </span>
        </div>
      </div>
    </button>
  );
}
