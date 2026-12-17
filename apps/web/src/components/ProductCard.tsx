import { motion } from 'framer-motion';
import { Plus, PackageX } from 'lucide-react';
import { rupiah } from '../lib/format';
import type { Product } from '../lib/types';

export default function ProductCard({ product, index, inCart, onAdd }: { product: Product; index: number; inCart: number; onAdd: (p: Product) => void }) {
  const soldOut = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= 10;
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.035, 0.4), duration: 0.35, ease: 'easeOut' }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => onAdd(product)}
      disabled={soldOut}
      className={`card group relative overflow-hidden p-2.5 text-left transition-shadow hover:shadow-[0_10px_28px_rgba(16,28,52,0.10)] ${soldOut ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      <div className="relative h-[104px] w-full overflow-hidden rounded-[12px] bg-[#F2F5FA]">
        <img src={product.image} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]" />
        <span className="absolute left-2 top-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-600 backdrop-blur-sm">{product.category}</span>
        {inCart > 0 && <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-bold text-white shadow-lg">{inCart}</span>}
        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0C1B36]/55 text-white">
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold backdrop-blur"><PackageX size={12} /> Stok habis</span>
          </div>
        )}
      </div>
      <div className="px-1 pb-0.5 pt-2.5">
        <div className="line-clamp-1 text-[12.5px] font-bold leading-tight text-[#101C34]">{product.name}</div>
        <div className="mt-1 flex items-end justify-between gap-1">
          <div>
            <div className="text-[14px] font-extrabold tracking-[-0.02em] text-[var(--accent)]">{rupiah(product.price)}</div>
            <div className={`mt-0.5 text-[10px] font-medium ${low ? 'text-amber-600' : 'text-slate-400'}`}>{soldOut ? 'Tidak tersedia' : `Stok ${product.stock} ${product.unit}`}</div>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-[#EAF1FF] text-[var(--accent)] transition group-hover:bg-[var(--accent)] group-hover:text-white">
            <Plus size={15} strokeWidth={2.4} />
          </span>
        </div>
      </div>
    </motion.button>
  );
}
