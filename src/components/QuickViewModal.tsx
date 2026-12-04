import { useCallback, useEffect, useState } from 'react';
import { Check, ShieldCheck, Truck, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { useOverlayBehavior } from '../utils/useOverlayBehavior';
import { SafeImage } from './SafeImage';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart, state } = useCms();
  const { navigate } = useRouter();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [activeImage, setActiveImage] = useState(0);

  const handleClose = useCallback(() => {
    setQuickViewProduct(null);
  }, [setQuickViewProduct]);

  useOverlayBehavior(Boolean(quickViewProduct), handleClose);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedVariantId(quickViewProduct.variants[0]?.id || '');
      setActiveImage(0);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const product = quickViewProduct;

  const handleOrderNow = () => {
    addToCart(product.id, selectedVariantId, 1, false);
    setQuickViewProduct(null);
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overscroll-contain">
      <button
        type="button"
        aria-label="Close quick view"
        onClick={handleClose}
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] touch-none animate-overlay-fade"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view ${product.name}`}
        className="relative z-10 bg-white rounded-2xl border border-[#E5E7EB] max-w-3xl w-full max-h-[94dvh] overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2 animate-modal-pop"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close quick view modal"
          className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20 w-9 h-9 rounded-full bg-white/95 border border-[#E5E7EB] shadow-xs flex items-center justify-center text-[#111111] hover:bg-[#F8F9FA] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left / Top Image Zone (Compact height on mobile so entire modal fits without scrolling) */}
        <div className="relative bg-[#F8F9FA] p-2.5 sm:p-4 flex flex-col justify-center">
          <div className="relative h-44 sm:h-60 md:h-auto md:aspect-[4/3] w-full rounded-xl overflow-hidden bg-white">
            <SafeImage
              src={product.images[activeImage] || product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            {/* Compact Floating Thumbnails on Mobile (< md) */}
            {product.images.length > 1 && (
              <div className="md:hidden absolute bottom-2 left-2 right-2 flex items-center justify-center gap-1.5">
                {product.images.slice(0, 4).map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    aria-label={`Show image ${idx + 1}`}
                    className={`w-10 h-10 rounded-lg overflow-hidden border-2 bg-white shadow-sm transition-transform ${
                      idx === activeImage ? 'border-[#E05A2B] scale-105' : 'border-white/80 opacity-85'
                    }`}
                  >
                    <SafeImage
                      src={img}
                      alt={`${product.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Desktop Thumbnails (md+) */}
          {product.images.length > 1 && (
            <div className="hidden md:flex gap-2 mt-3">
              {product.images.slice(0, 4).map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  aria-label={`Show image ${idx + 1}`}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                    idx === activeImage ? 'border-[#E05A2B]' : 'border-transparent opacity-70'
                  }`}
                >
                  <SafeImage
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right / Bottom Details Zone (Zero-scroll balanced spacing on mobile) */}
        <div className="p-4 sm:p-6 flex flex-col justify-between space-y-2.5 sm:space-y-4">
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#555B66] font-mono-tabular">
              <span>SKU: {product.sku}</span>
              <span className={product.stockQty > 0 ? 'text-emerald-700 font-semibold' : 'text-red-600'}>
                {product.stockQty > 0 ? '● In Stock' : 'Out of Stock'}
              </span>
            </div>

            <h2 className="text-base sm:text-xl font-semibold text-[#111111] leading-snug line-clamp-2">
              {product.name}
            </h2>

            <div className="flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-[#111111] tabular-nums">
                {formatBDT(product.priceBdt)}
              </span>
              {product.compareAtBdt && product.compareAtBdt > product.priceBdt && (
                <span className="text-xs sm:text-sm text-[#555B66] line-through tabular-nums">
                  {formatBDT(product.compareAtBdt)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] sm:text-xs text-[#555B66] py-1.5 sm:py-2 border-y border-[#E5E7EB]">
              <span className="inline-flex items-center gap-1 text-[#111111]">
                <Truck className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" />
                {state.settings.theme.freeDeliveryBadgeText}
              </span>
              <span className="inline-flex items-center gap-1 text-[#111111]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" />
                {state.settings.theme.codBadgeText}
              </span>
            </div>

            {product.variants.length > 0 && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <p className="text-xs font-medium text-[#555B66] truncate">
                  Color:{' '}
                  <span className="text-[#111111] font-semibold">
                    {product.variants.find((v) => v.id === selectedVariantId)?.name}
                  </span>
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      aria-label={`Select color ${v.name}`}
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                        selectedVariantId === v.id
                          ? 'border-[#111111] scale-105'
                          : 'border-[#E5E7EB]'
                      }`}
                      style={{ backgroundColor: v.swatchHex }}
                    >
                      {selectedVariantId === v.id && (
                        <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <dl className="text-[11px] sm:text-xs text-[#555B66] space-y-0.5 sm:space-y-1">
              <div className="flex justify-between gap-2">
                <dt>Dimensions</dt>
                <dd className="text-[#111111] text-right truncate">{product.specs.dimensions}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Warranty</dt>
                <dd className="text-[#111111] text-right truncate">{product.warrantyText}</dd>
              </div>
            </dl>
          </div>

          <div className="space-y-2 pt-1 sm:pt-2">
            <button
              type="button"
              onClick={handleOrderNow}
              className="w-full py-2.5 sm:py-3 bg-[#E05A2B] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#C84B20] transition-colors cursor-pointer"
            >
              অর্ডার করুন (Cash on Delivery)
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  addToCart(product.id, selectedVariantId, 1, true);
                  setQuickViewProduct(null);
                }}
                className="py-2 sm:py-2.5 border border-[#111111] text-[#111111] text-xs font-semibold rounded-xl hover:bg-[#F8F9FA] transition-colors cursor-pointer"
              >
                Add to Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickViewProduct(null);
                  navigate(`/product/${product.slug}`);
                }}
                className="py-2 sm:py-2.5 border border-[#E5E7EB] text-[#555B66] text-xs font-medium rounded-xl hover:text-[#111111] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
              >
                Full Details →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
