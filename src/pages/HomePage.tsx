import { useMemo, useState } from 'react';
import { ChevronDown, Play, X } from 'lucide-react';
import { HeroSlider } from '../components/HeroSlider';
import { ProductCard } from '../components/ProductCard';
import { RichTextView } from '../components/RichTextView';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import type { VideoShowcaseItem } from '../types/cms';
import { formatBDT } from '../utils/commerce';
import { stripHtmlToText } from '../utils/security';

export function HomePage() {
  const { state } = useCms();
  const { homeSections, settings } = state;

  const [trendingTab, setTrendingTab] = useState<'new' | 'trending'>('new');
  const [openFaqId, setOpenFaqId] = useState<string | null>(state.faqs[0]?.id || null);
  const [activeVideo, setActiveVideo] = useState<VideoShowcaseItem | null>(null);

  const visibleCategories = useMemo(
    () => state.categories.filter((c) => c.isVisible).sort((a, b) => a.sortOrder - b.sortOrder),
    [state.categories]
  );

  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status === 'active'),
    [state.products]
  );

  const bestSellers = useMemo(
    () => activeProducts.filter((p) => p.isBestSeller),
    [activeProducts]
  );

  const trendingGridProducts = useMemo(() => {
    const filtered = activeProducts.filter((p) =>
      trendingTab === 'new' ? p.isNewArrival : p.isTrending
    );
    return (filtered.length > 0 ? filtered : activeProducts).slice(0, 8);
  }, [activeProducts, trendingTab]);

  const visibleFaqs = useMemo(
    () => state.faqs.filter((f) => f.isVisible).sort((a, b) => a.sortOrder - b.sortOrder),
    [state.faqs]
  );

  const visibleBanners = useMemo(
    () => state.splitBanners.filter((b) => b.isVisible),
    [state.splitBanners]
  );

  const visibleVideos = useMemo(
    () => state.videoShowcase.filter((v) => v.isVisible),
    [state.videoShowcase]
  );

  // Structured Data: FurnitureStore/LocalBusiness + FAQPage
  const schemas = useMemo(() => {
    const storeSchema = {
      '@context': 'https://schema.org',
      '@type': 'FurnitureStore',
      name: settings.brandName,
      url: 'https://chairangan.com',
      telephone: settings.phone,
      email: settings.email,
      priceRange: '৳৳',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'North Jatrabari',
        addressLocality: 'Dhaka',
        postalCode: '1204',
        addressCountry: 'BD',
      },
      areaServed: 'Bangladesh',
      sameAs: [settings.facebookUrl, settings.instagramUrl, settings.youtubeUrl].filter(Boolean),
    };

    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: visibleFaqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: stripHtmlToText(faq.answerHtml),
        },
      })),
    };

    return [storeSchema, faqSchema];
  }, [settings, visibleFaqs]);

  return (
    <main>
      <SeoHead
        title={`${settings.brandName} — Modern Seating & Furniture Bangladesh | Free Home Delivery`}
        description={`${settings.freeDeliveryPolicyShort} ও ${settings.codPolicyShort}. Sofa, Boss Chair, Visitor Chair, Mesh Chair & Leather Stool from ${settings.address}.`}
        canonicalPath="/"
        schemas={schemas}
        googleVerification={settings.marketing.googleSearchConsoleTag}
        bingVerification={settings.marketing.bingWebmasterTag}
      />

      {/* 1. Full-Width Swipe-Only Hero Slider */}
      {homeSections.showHero && (
        <HeroSlider slides={state.heroSlides} autoSlideMs={settings.heroAutoSlideMs} />
      )}

      {/* 2. Space / Category Showcase */}
      {homeSections.showCategories && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E05A2B]">
                {homeSections.categorySectionEyebrow}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#111111] leading-snug">
                <RichTextView as="span" html={homeSections.categorySectionTitleHtml} />
              </h2>
              <RichTextView
                html={homeSections.categorySectionBodyHtml}
                className="text-sm sm:text-[15px] text-[#555B66] leading-relaxed"
              />
              <div className="pt-2">
                <Link
                  to={homeSections.categorySectionCtaHref}
                  className="inline-block text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#111111] border-b border-[#111111] pb-1 hover:text-[#E05A2B] hover:border-[#E05A2B] transition-colors"
                >
                  {homeSections.categorySectionCtaLabel}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-5">
              {visibleCategories.map((cat, idx) => (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className={`group relative overflow-hidden rounded-xl bg-[#E5E7EB] ${
                    idx === 0 ? 'col-span-2 sm:col-span-2 aspect-[16/10]' : 'aspect-[4/3] sm:aspect-[4/4]'
                  }`}
                >
                  <SafeImage
                    src={cat.heroImage}
                    alt={cat.name}
                    fallbackTitle={cat.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  {/* Hover dark overlay + inset hairline frame + centered title */}
                  <div className="absolute inset-0 bg-black/35 group-hover:bg-black/55 transition-colors duration-300" />
                  <div className="absolute inset-3 sm:inset-4 border border-white/35 group-hover:border-white/75 rounded-lg transition-colors duration-300 flex flex-col items-center justify-center text-center p-2">
                    <span className="text-white text-base sm:text-lg font-semibold tracking-wide">
                      {cat.name}
                    </span>
                    <span className="text-white/80 text-[11px] sm:text-xs mt-0.5">
                      {cat.banglaLabel}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Best Sellers / Featured Horizontal Scrollable Carousel */}
      {homeSections.showBestSellers && bestSellers.length > 0 && (
        <section className="border-y border-[#E5E7EB] bg-[#F8F9FA] py-14 lg:py-20">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
                  <RichTextView as="span" html={homeSections.bestSellersTitleHtml} />
                </h2>
                <p className="text-sm text-[#555B66] mt-1.5">
                  <RichTextView as="span" html={homeSections.bestSellersSubtitleHtml} />
                </p>
              </div>
              <Link
                to="/shop"
                className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#111111] border-b border-[#111111] pb-1 self-start sm:self-auto hover:text-[#E05A2B] hover:border-[#E05A2B] transition-colors whitespace-nowrap"
              >
                View All Products
              </Link>
            </div>

            <div className="flex gap-4 sm:gap-5 overflow-x-auto pb-3 snap-x snap-mandatory scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
              {bestSellers.map((product) => (
                <div
                  key={product.id}
                  className="w-[74vw] sm:w-[270px] lg:w-[295px] shrink-0 snap-start"
                >
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Full-Width Edge-to-Edge Lifestyle Image Overlay Banners */}
      {homeSections.showSplitBanners && visibleBanners.length > 0 && (
        <section className="w-full space-y-0">
          {visibleBanners.map((banner, idx) => {
            const alignRight = banner.imageSide === 'left';
            return (
              <div
                key={banner.id}
                className={`relative w-full min-h-[340px] sm:min-h-[420px] lg:min-h-[500px] overflow-hidden bg-[#111111] flex items-center ${
                  idx > 0 ? 'border-t border-white/15' : ''
                }`}
              >
                <SafeImage
                  src={banner.imageUrl}
                  alt={stripHtmlToText(banner.titleHtml)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className={`absolute inset-0 ${
                    alignRight
                      ? 'bg-gradient-to-t from-black/80 via-black/50 to-black/30 lg:bg-gradient-to-l lg:from-black/80 lg:via-black/50 lg:to-black/20'
                      : 'bg-gradient-to-t from-black/80 via-black/50 to-black/30 lg:bg-gradient-to-r lg:from-black/80 lg:via-black/50 lg:to-black/20'
                  }`}
                  aria-hidden="true"
                />
                <div className="relative z-10 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16 lg:py-20">
                  <div
                    className={`max-w-xl space-y-3.5 sm:space-y-4 text-white ${
                      alignRight ? 'lg:ml-auto lg:text-right' : ''
                    }`}
                  >
                    <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#FF9B76]">
                      {banner.eyebrow}
                    </p>
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-white leading-snug">
                      <RichTextView as="span" html={banner.titleHtml} />
                    </h2>
                    <RichTextView
                      html={banner.bodyHtml}
                      className="text-sm sm:text-[15px] text-white/90 leading-relaxed"
                    />
                    <div className="pt-2">
                      <Link
                        to={banner.ctaHref}
                        className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase text-white border-b-2 border-[#E05A2B] pb-1.5 hover:text-[#FF9B76] hover:border-[#FF9B76] transition-colors"
                      >
                        {banner.ctaLabel}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 5. New Arrivals / What's Trending Toggle Grid */}
      {homeSections.showTrendingGrid && (
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
              <RichTextView as="span" html={homeSections.trendingSectionTitleHtml} />
            </h2>
            <div
              role="tablist"
              aria-label="Filter collection view"
              className="inline-flex items-center p-1 bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={trendingTab === 'new'}
                onClick={() => setTrendingTab('new')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  trendingTab === 'new'
                    ? 'bg-[#E05A2B] text-white shadow-xs'
                    : 'text-[#555B66] hover:text-[#111111]'
                }`}
              >
                New Arrivals
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={trendingTab === 'trending'}
                onClick={() => setTrendingTab('trending')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  trendingTab === 'trending'
                    ? 'bg-[#E05A2B] text-white shadow-xs'
                    : 'text-[#555B66] hover:text-[#111111]'
                }`}
              >
                What&apos;s Trending
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {trendingGridProducts.map((product) => (
              <Link
                key={product.id}
                to={`/product/${product.slug}`}
                className="group relative aspect-[4/5] rounded-xl overflow-hidden bg-[#E5E7EB]"
              >
                <SafeImage
                  src={product.images[0]}
                  alt={product.name}
                  fallbackTitle={product.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-3.5 sm:p-4 text-white">
                  <p className="text-xs sm:text-sm font-semibold leading-snug line-clamp-2">
                    {product.name}
                  </p>
                  <p className="text-xs sm:text-sm text-white/90 mt-1 font-medium tabular-nums">
                    {formatBDT(product.priceBdt)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Real Delivery & Short Video Showcase */}
      {homeSections.showVideoShowcase && visibleVideos.length > 0 && (
        <section className="bg-[#F8F9FA] border-y border-[#E5E7EB] py-14 lg:py-20">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl mb-8">
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
                <RichTextView as="span" html={homeSections.videoSectionTitleHtml} />
              </h2>
              <p className="text-sm text-[#555B66] mt-1.5">
                <RichTextView as="span" html={homeSections.videoSectionSubtitleHtml} />
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {visibleVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => setActiveVideo(vid)}
                  aria-label={`Preview delivery showcase: ${vid.title}`}
                  className="group relative aspect-[9/14] rounded-xl overflow-hidden bg-[#111111] text-left cursor-pointer"
                >
                  <SafeImage
                    src={vid.thumbnailUrl}
                    alt={vid.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-white/90 text-[#111111] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-3.5 sm:p-4 text-white">
                    <span className="text-[11px] text-white/75 font-mono-tabular">
                      {vid.customerLocation} · {vid.duration}
                    </span>
                    <p className="text-xs sm:text-sm font-semibold mt-0.5 leading-snug">
                      {vid.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Answer-First FAQ Section (GEO / AI Search Optimized) */}
      {homeSections.showFaq && visibleFaqs.length > 0 && (
        <section className="max-w-[920px] mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
              <RichTextView as="span" html={homeSections.faqSectionTitleHtml} />
            </h2>
            <p className="text-sm text-[#555B66] mt-2">
              <RichTextView as="span" html={homeSections.faqSectionSubtitleHtml} />
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] bg-white rounded-2xl px-5 sm:px-7">
            {visibleFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="py-4 sm:py-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-[#111111]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#555B66] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pt-3 pr-6 text-sm text-[#555B66] leading-relaxed">
                      <RichTextView html={faq.answerHtml} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Video Showcase Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close delivery preview"
            onClick={() => setActiveVideo(null)}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-label={activeVideo.title}
            className="relative z-10 bg-white rounded-2xl overflow-hidden max-w-md w-full shadow-2xl border border-[#E5E7EB]"
          >
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              aria-label="Close preview modal"
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-[4/4] bg-[#111111] relative">
              <SafeImage
                src={activeVideo.thumbnailUrl}
                alt={activeVideo.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 bg-black/70 text-white text-xs px-3 py-1 rounded-md">
                Verified Delivery · {activeVideo.customerLocation}
              </div>
            </div>
            <div className="p-5 space-y-3">
              <h3 className="text-base font-semibold text-[#111111]">{activeVideo.title}</h3>
              <RichTextView html={activeVideo.captionHtml} className="text-sm text-[#555B66]" />
              <div className="pt-1">
                <Link
                  to={`/product/${activeVideo.productSlug}`}
                  onClick={() => setActiveVideo(null)}
                  className="inline-block w-full text-center py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] transition-colors"
                >
                  View Featured Product →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
