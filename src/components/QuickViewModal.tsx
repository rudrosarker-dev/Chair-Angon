import { useEffect, useState } from 'react';
import { Check, ShieldCheck, Truck, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { SafeImage } from './SafeImage';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart, state } = useCms();
  const { navigate } = useRouter();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [activeImage, setActiveImage] = useState(0);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close quick view"
        onClick={() => setQuickViewProduct(null)}
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-label={`Quick view ${product.name}`}
        className="relative z-10 bg-white rounded-2xl border border-[#E5E7EB] max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-2"
      >
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          aria-label="Close quick view modal"
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white/90 border border-[#E5E7EB] flex items-center justify-center text-[#111111] hover:bg-[#F8F9FA]"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Image */}
        <div className="bg-[#F8F9FA] p-4 flex flex-col gap-3">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-white">
            <SafeImage
              src={product.images[activeImage] || product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.slice(0, 4).map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  aria-label={`Show image ${idx + 1}`}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors ${
                    idx === activeImage ? 'border-[#E05A2B]' : 'border-transparent opacity-70'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Details */}
        <div className="p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="text-xs text-[#555B66] font-mono-tabular">
              SKU: {product.sku} · {product.stockQty > 0 ? 'In Stock' : 'Out of Stock'}
            </div>
            <h2 className="text-xl font-semibold text-[#111111] leading-snug">{product.name}</h2>
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl font-bold text-[#111111] tabular-nums">
                {formatBDT(product.priceBdt)}
              </span>
              {product.compareAtBdt && product.compareAtBdt > product.priceBdt && (
                <span className="text-sm text-[#555B66] line-through tabular-nums">
                  {formatBDT(product.compareAtBdt)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-[#555B66] py-2 border-y border-[#E5E7EB]">
              <span className="inline-flex items-center gap-1.5 text-[#111111]">
                <Truck className="w-3.5 h-3.5 text-[#E05A2B]" />
                {state.settings.theme.freeDeliveryBadgeText}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#111111]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E05A2B]" />
                {state.settings.theme.codBadgeText}
              </span>
            </div>

            {product.variants.length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#555B66] mb-2">
                  Color / Finish:{' '}
                  <span className="text-[#111111]">
                    {product.variants.find((v) => v.id === selectedVariantId)?.name}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      aria-label={`Select color ${v.name}`}
                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-transform ${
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

            <dl className="text-xs text-[#555B66] space-y-1 pt-1">
              <div className="flex justify-between gap-3">
                <dt>Dimensions</dt>
                <dd className="text-[#111111] text-right">{product.specs.dimensions}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Warranty</dt>
                <dd className="text-[#111111] text-right">{product.warrantyText}</dd>
              </div>
            </dl>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleOrderNow}
              className="w-full py-3 bg-[#E05A2B] text-white text-sm font-semibold rounded-xl hover:bg-[#C84B20] transition-colors cursor-pointer"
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
                className="py-2.5 border border-[#111111] text-[#111111] text-xs font-semibold rounded-xl hover:bg-[#F8F9FA] transition-colors cursor-pointer"
              >
                Add to Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickViewProduct(null);
                  navigate(`/product/${product.slug}`);
                }}
                className="py-2.5 border border-[#E5E7EB] text-[#555B66] text-xs font-medium rounded-xl hover:text-[#111111] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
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
