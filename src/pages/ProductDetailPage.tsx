import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Maximize2,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { RichTextView } from '../components/RichTextView';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { Link, useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { stripHtmlToText } from '../utils/security';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { state, addToCart, trackEvent } = useCms();
  const { navigate } = useRouter();

  const product = state.products.find((p) => p.slug === slug);
  const category = product
    ? state.categories.find((c) => c.slug === product.categorySlug)
    : undefined;

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [qty, setQty] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<string>('specs');

  useEffect(() => {
    if (product) {
      setActiveImgIdx(0);
      setSelectedVariantId(product.variants[0]?.id || '');
      setQty(1);
      trackEvent('ViewContent', {
        pagePath: `/product/${product.slug}`,
        productSlug: product.slug,
        valueBdt: product.priceBdt,
      });
    }
  }, [product?.id]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return state.products
      .filter((p) => p.status === 'active' && p.id !== product.id && p.categorySlug === product.categorySlug)
      .slice(0, 3);
  }, [product, state.products]);

  const schemas = useMemo(() => {
    if (!product) return [];
    const productSchema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      image: product.images,
      description: stripHtmlToText(product.descriptionHtml),
      brand: {
        '@type': 'Brand',
        name: state.settings.brandName,
      },
      offers: {
        '@type': 'Offer',
        url: `https://chairangan.com/product/${product.slug}`,
        priceCurrency: 'BDT',
        price: product.priceBdt,
        availability:
          product.stockQty > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        shippingDetails: {
          '@type': 'OfferShippingDetails',
          shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'BDT' },
          shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'BD' },
        },
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount,
      },
    };

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chairangan.com/' },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://chairangan.com/shop' },
        ...(category
          ? [
              {
                '@type': 'ListItem',
                position: 3,
                name: category.name,
                item: `https://chairangan.com/category/${category.slug}`,
              },
            ]
          : []),
        {
          '@type': 'ListItem',
          position: category ? 4 : 3,
          name: product.name,
          item: `https://chairangan.com/product/${product.slug}`,
        },
      ],
    };

    return [productSchema, breadcrumbSchema];
  }, [product, category, state.settings.brandName]);

  if (!product) {
    return (
      <main className="pt-28 pb-20 px-4 text-center max-w-lg mx-auto">
        <h1 className="text-2xl font-semibold text-[#111111]">Product Not Found</h1>
        <p className="text-sm text-[#555B66] mt-2 mb-6">
          This furniture item may have been removed or renamed.
        </p>
        <Link
          to="/shop"
          className="inline-block px-6 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-xl"
        >
          Back to Shop
        </Link>
      </main>
    );
  }

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId);
  const waNum = state.settings.whatsappNumber.replace(/\D/g, '') || '8801910048182';
  const waHref = `https://wa.me/${waNum}?text=${encodeURIComponent(
    `আসসালামু আলাইকুম CHAIR ANGAN, আমি "${product.name}" (SKU: ${product.sku}, কালার: ${
      selectedVariant?.name || 'Standard'
    }, পরিমাণ: ${qty}টি, মূল্য: ${formatBDT(product.priceBdt * qty)}) ক্যাশ অন ডেলিভারিতে অর্ডার করতে চাই।`
  )}`;

  const handleCodOrderNow = () => {
    addToCart(product.id, selectedVariantId, qty, false);
    navigate('/checkout');
  };

  return (
    <main className="pt-16 lg:pt-[74px] pb-20 lg:pb-12">
      <SeoHead
        title={`${product.name} (${formatBDT(product.priceBdt)}) | ${state.settings.brandName}`}
        description={`${stripHtmlToText(product.descriptionHtml)} Free Home Delivery in Bangladesh & Inspect-and-Pay COD.`}
        canonicalPath={`/product/${product.slug}`}
        schemas={schemas}
      />

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#555B66] mb-6">
          <Link to="/" className="hover:text-[#111111]">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/shop" className="hover:text-[#111111]">Shop</Link>
          {category && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link to={`/category/${category.slug}`} className="hover:text-[#111111]">
                {category.name}
              </Link>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#111111] font-medium truncate">{product.name}</span>
        </nav>

        {/* 60% Gallery Left / 40% Buy Box Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Gallery Column (7 cols ~ 58-60%) */}
          <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-24">
            <div className="flex flex-col-reverse sm:flex-row gap-3">
              {/* Vertical Thumbnail Rail */}
              {product.images.length > 1 && (
                <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
                  {product.images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImgIdx(idx)}
                      aria-label={`View image ${idx + 1} of ${product.name}`}
                      className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer bg-white ${
                        idx === activeImgIdx
                          ? 'border-[#E05A2B]'
                          : 'border-[#E5E7EB] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Main 4:3 Stage */}
              <div className="relative flex-1 aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-[#E5E7EB]">
                <SafeImage
                  src={product.images[activeImgIdx] || product.images[0]}
                  alt={product.name}
                  loading="eager"
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Open fullscreen zoom view"
                  className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-white/90 border border-[#E5E7EB] text-[#111111] flex items-center justify-center hover:bg-[#111111] hover:text-white transition-colors shadow-sm cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#555B66]">
              * প্রাকৃতিক কাঠের টেক্সচার ও মোবাইল/মনিটরের আলোর কারণে আসল রঙের সামান্য পার্থক্য হতে পারে।
            </p>
          </div>

          {/* Buy Box Column (5 cols ~ 40%) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-7 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#555B66]">
                  <span className="font-mono-tabular">SKU: {product.sku}</span>
                  <span className={product.stockQty > 0 ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                    {product.stockQty > 0 ? `In Stock (${product.stockQty} ready)` : 'Out of Stock'}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-semibold text-[#111111] leading-snug">
                  {product.name}
                </h1>
                <div className="flex items-baseline gap-3 pt-1">
                  <span className="text-2xl sm:text-3xl font-bold text-[#111111] tabular-nums">
                    {formatBDT(product.priceBdt)}
                  </span>
                  {product.compareAtBdt && product.compareAtBdt > product.priceBdt && (
                    <span className="text-base text-[#555B66] line-through tabular-nums">
                      {formatBDT(product.compareAtBdt)}
                    </span>
                  )}
                </div>
              </div>

              {/* Trust Strip: Free Delivery + Inspect & Pay COD */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-xs">
                <div className="flex items-center gap-2 text-[#111111] font-medium">
                  <Truck className="w-4 h-4 text-[#E05A2B] shrink-0" />
                  <span>{state.settings.freeDeliveryPolicyShort}</span>
                </div>
                <div className="flex items-center gap-2 text-[#111111] font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#E05A2B] shrink-0" />
                  <span>{state.settings.codPolicyShort}</span>
                </div>
              </div>

              {/* Variants */}
              {product.variants.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#555B66] mb-2.5">
                    Finish / Color:{' '}
                    <span className="text-[#111111] font-semibold">{selectedVariant?.name}</span>
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {product.variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        aria-label={`Choose finish ${variant.name}`}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          selectedVariantId === variant.id
                            ? 'border-[#E05A2B] bg-[#E05A2B]/5 text-[#111111]'
                            : 'border-[#E5E7EB] text-[#555B66] hover:border-[#E05A2B]/50'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/15 flex items-center justify-center"
                          style={{ backgroundColor: variant.swatchHex }}
                        >
                          {selectedVariantId === variant.id && (
                            <Check className="w-2.5 h-2.5 text-white drop-shadow" />
                          )}
                        </span>
                        <span>{variant.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Stepper */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#555B66]">Quantity</span>
                <div className="inline-flex items-center border border-[#E5E7EB] rounded-xl bg-[#F8F9FA]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-[#111111] hover:bg-white rounded-l-xl"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(Math.max(1, product.stockQty), q + 1))}
                    className="p-2.5 text-[#111111] hover:bg-white rounded-r-xl"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={product.stockQty <= 0}
                  onClick={handleCodOrderNow}
                  className="w-full py-3.5 bg-[#E05A2B] text-white text-sm font-semibold rounded-xl hover:bg-[#C84B20] transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  অর্ডার করুন (Cash on Delivery)
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={product.stockQty <= 0}
                    onClick={() => addToCart(product.id, selectedVariantId, qty, true)}
                    className="py-3 border border-[#111111] text-[#111111] text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                  >
                    Add to Cart
                  </button>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 border border-[#25D366] text-[#15803D] bg-[#25D366]/5 text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#25D366]/15 transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp-এ অর্ডার</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Collapsible Accordions (Description, Dimensions & Material Table, Delivery, Warranty) */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#E5E7EB] px-5">
              {[
                {
                  id: 'desc',
                  title: 'Description',
                  content: <RichTextView html={product.descriptionHtml} className="text-sm text-[#555B66] leading-relaxed" />,
                },
                {
                  id: 'specs',
                  title: 'Dimensions & Material Specifications',
                  content: (
                    <table className="w-full text-xs sm:text-sm">
                      <tbody className="divide-y divide-[#E5E7EB]/60">
                        <tr>
                          <td className="py-2 text-[#555B66] w-2/5">Dimensions</td>
                          <td className="py-2 text-[#111111] font-medium">{product.specs.dimensions}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-[#555B66]">Materials</td>
                          <td className="py-2 text-[#111111] font-medium">{product.specs.material}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-[#555B66]">Weight Capacity</td>
                          <td className="py-2 text-[#111111] font-medium">{product.specs.weightCapacity}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-[#555B66]">Base &amp; Frame</td>
                          <td className="py-2 text-[#111111] font-medium">{product.specs.baseType}</td>
                        </tr>
                        <tr>
                          <td className="py-2 text-[#555B66]">Assembly</td>
                          <td className="py-2 text-[#111111] font-medium">{product.specs.assembly}</td>
                        </tr>
                      </tbody>
                    </table>
                  ),
                },
                {
                  id: 'delivery',
                  title: 'Delivery & Return Policy',
                  content: (
                    <div className="text-sm text-[#555B66] space-y-2 leading-relaxed">
                      <p>
                        <b>{state.settings.freeDeliveryPolicyShort}:</b> ঢাকায় ২৪–৪৮ ঘণ্টা এবং সারা বাংলাদেশের ৬৪ জেলায় ২–৪ কর্মদিবসে ৳০ চার্জে ডেলিভারি।
                      </p>
                      <p>
                        <b>{state.settings.codPolicyShort}:</b> পণ্য হাতে পেয়ে খুলে যাচাই করে টাকা পরিশোধ করুন।
                      </p>
                    </div>
                  ),
                },
                {
                  id: 'warranty',
                  title: 'Warranty & After-Sales Service',
                  content: (
                    <p className="text-sm text-[#555B66] leading-relaxed">
                      {product.warrantyText}. ওয়ারেন্টি ও সার্ভিসের জন্য আপনার অর্ডার আইডি সংরক্ষণ করুন এবং কল করুন {state.settings.phone}।
                    </p>
                  ),
                },
              ].map((acc) => {
                const isOpen = openAccordion === acc.id;
                return (
                  <div key={acc.id} className="py-4">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenAccordion(isOpen ? '' : acc.id)}
                      className="w-full flex items-center justify-between text-left text-sm font-semibold text-[#111111] cursor-pointer"
                    >
                      <span>{acc.title}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#555B66] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && <div className="pt-3">{acc.content}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E5E7EB]">
            <h2 className="text-xl sm:text-2xl font-semibold text-[#111111] mb-6">
              You May Also Like
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Order Bar (compact <= 64px to respect 15% mobile sticky cap) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-[#555B66] leading-none">Free Delivery · COD</p>
          <p className="text-base font-bold text-[#111111] tabular-nums mt-0.5">
            {formatBDT(product.priceBdt * qty)}
          </p>
        </div>
        <button
          type="button"
          onClick={handleCodOrderNow}
          className="px-5 py-2.5 bg-[#E05A2B] text-white text-xs font-semibold rounded-xl hover:bg-[#C84B20] transition-colors whitespace-nowrap"
        >
          অর্ডার করুন (COD)
        </button>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen image"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-4xl w-full max-h-[85vh] aspect-[4/3]">
            <SafeImage
              src={product.images[activeImgIdx] || product.images[0]}
              alt={product.name}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </main>
  );
}
