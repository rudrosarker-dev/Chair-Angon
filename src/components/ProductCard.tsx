import { Eye } from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import type { Product } from '../types/cms';
import { formatBDT } from '../utils/commerce';
import { SafeImage } from './SafeImage';

export function ProductCard({ product }: { product: Product }) {
  const { setQuickViewProduct, state } = useCms();
  const category = state.categories.find((c) => c.slug === product.categorySlug);
  const secondaryImage = product.images[1];

  return (
    <article className="group flex flex-col bg-white rounded-xl border border-[#E5E7EB] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* 4:3 Media Surface with hover second-image swap */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F8F9FA]">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <SafeImage
            src={product.images[0]}
            alt={product.name}
            fallbackTitle={product.name}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              secondaryImage ? 'group-hover:opacity-0' : 'group-hover:scale-[1.03] transition-transform'
            }`}
          />
          {secondaryImage && (
            <SafeImage
              src={secondaryImage}
              alt={`${product.name} alternate angle`}
              fallbackTitle={product.name}
              className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            />
          )}
        </Link>

        {/* Quick View Button */}
        <button
          type="button"
          onClick={() => setQuickViewProduct(product)}
          aria-label={`Quick view ${product.name}`}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 text-[#111111] text-xs font-medium shadow-sm border border-[#E5E7EB] opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-[#111111] hover:text-white cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Quick View</span>
        </button>
      </div>

      {/* Editorial Metadata & Pricing */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#555B66] mb-1.5">
            <span>{category?.name || product.categorySlug}</span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#E05A2B]/10 text-[#E05A2B] text-[10px] sm:text-[11px] font-semibold">
              {state.settings.theme.freeDeliveryBadgeText}
            </span>
          </div>
          <Link to={`/product/${product.slug}`}>
            <h3 className="text-sm sm:text-[15px] font-semibold text-[#111111] leading-snug line-clamp-2 group-hover:text-[#E05A2B] transition-colors">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 pt-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm sm:text-[15px] font-bold text-[#111111] tabular-nums whitespace-nowrap">
              {formatBDT(product.priceBdt)}
            </span>
            {product.compareAtBdt && product.compareAtBdt > product.priceBdt && (
              <span className="text-[11px] sm:text-xs text-[#555B66] line-through tabular-nums whitespace-nowrap">
                {formatBDT(product.compareAtBdt)}
              </span>
            )}
          </div>
          <span className="text-[10px] sm:text-[11px] text-[#555B66] whitespace-nowrap">
            {product.stockQty > 0 ? 'In Stock' : 'Out of Stock'}
          </span>
        </div>
      </div>
    </article>
  );
}
