import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Loader2, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { Link, useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { useOverlayBehavior } from '../utils/useOverlayBehavior';

type SortMode = 'default' | 'newest' | 'price_asc' | 'price_desc';

export function ShopPage({ categorySlug }: { categorySlug?: string }) {
  const { state } = useCms();
  const { search } = useRouter();
  const urlQuery = new URLSearchParams(search).get('q') || '';

  const [filterOpen, setFilterOpen] = useState(false);
  const closeFilterDrawer = useCallback(() => {
    setFilterOpen(false);
  }, []);
  useOverlayBehavior(filterOpen, closeFilterDrawer);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    categorySlug ? [categorySlug] : []
  );
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(80000);
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [visibleCount, setVisibleCount] = useState(9);
  const [isAppending, setIsAppending] = useState(false);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedCategories(categorySlug ? [categorySlug] : []);
    setVisibleCount(9);
    setIsAppending(false);
  }, [categorySlug]);

  const currentCategory = categorySlug
    ? state.categories.find((c) => c.slug === categorySlug)
    : undefined;

  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status === 'active'),
    [state.products]
  );

  const catalogMaxPrice = useMemo(
    () => Math.max(20000, ...activeProducts.map((p) => p.priceBdt)),
    [activeProducts]
  );

  useEffect(() => {
    setMaxPrice(catalogMaxPrice);
  }, [catalogMaxPrice]);

  const filteredProducts = useMemo(() => {
    const q = urlQuery.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(p.categorySlug)) {
        return false;
      }
      if (inStockOnly && p.stockQty <= 0) return false;
      if (p.priceBdt > maxPrice) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.categorySlug} ${p.specs.material}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'price_asc') return [...list].sort((a, b) => a.priceBdt - b.priceBdt);
    if (sortMode === 'price_desc') return [...list].sort((a, b) => b.priceBdt - a.priceBdt);
    if (sortMode === 'newest') {
      return [...list].sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
    }
    return list;
  }, [activeProducts, selectedCategories, inStockOnly, maxPrice, sortMode, urlQuery]);

  const displayedProducts = filteredProducts.slice(0, visibleCount);
  const hasMoreProducts = visibleCount < filteredProducts.length;

  useEffect(() => {
    setVisibleCount(9);
    setIsAppending(false);
  }, [selectedCategories, inStockOnly, maxPrice, sortMode, urlQuery]);

  useEffect(() => {
    if (!hasMoreProducts) {
      setIsAppending(false);
      return;
    }
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    let timerId: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting) return;
        setIsAppending(true);
        if (timerId !== null) window.clearTimeout(timerId);
        timerId = window.setTimeout(() => {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + 6));
          setIsAppending(false);
        }, 180);
      },
      { rootMargin: '220px 0px' }
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [hasMoreProducts, filteredProducts.length]);

  const toggleCategory = (slug: string) => {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const clearFilters = () => {
    setSelectedCategories(categorySlug ? [categorySlug] : []);
    setInStockOnly(false);
    setMaxPrice(catalogMaxPrice);
    setSortMode('default');
  };

  const pageTitle = currentCategory
    ? `${currentCategory.name} (${currentCategory.banglaLabel})`
    : urlQuery
      ? `Search: "${urlQuery}"`
      : 'All Seating & Furniture';

  const breadcrumbSchema = useMemo(() => {
    const items = [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://chairangan.com/' },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://chairangan.com/shop' },
    ];
    if (currentCategory) {
      items.push({
        '@type': 'ListItem',
        position: 3,
        name: currentCategory.name,
        item: `https://chairangan.com/category/${currentCategory.slug}`,
      });
    }
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items,
    };
  }, [currentCategory]);

  return (
    <main className="pt-14 lg:pt-[74px] bg-white">
      <SeoHead
        title={`${pageTitle} | ${state.settings.brandName}`}
        description={
          currentCategory?.subtitle ||
          `Browse ${state.settings.brandName} furniture with Free Nationwide Home Delivery and Inspect & Pay COD.`
        }
        canonicalPath={currentCategory ? `/category/${currentCategory.slug}` : '/shop'}
        schemas={[breadcrumbSchema]}
      />

      {/* Full-Width Edge-to-Edge Editorial Image Overlay Banner */}
      <section className="relative w-full h-[240px] sm:h-[320px] lg:h-[380px] overflow-hidden warm-banner-shimmer">
        <SafeImage
          src={currentCategory?.heroImage || state.heroSlides[0]?.imageUrl}
          alt={pageTitle}
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-black/25"
          aria-hidden="true"
        />
        <div className="relative z-10 h-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col items-center justify-center text-center space-y-2.5 sm:space-y-3.5">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-white/80"
          >
            <Link to="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-white/60" />
            <Link to="/shop" className="hover:text-white transition-colors">
              Shop
            </Link>
            {currentCategory && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-white/60" />
                <span className="text-white font-semibold">{currentCategory.name}</span>
              </>
            )}
          </nav>

          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-semibold text-white tracking-tight leading-tight max-w-3xl">
            {pageTitle}
          </h1>
          <p className="text-xs sm:text-sm lg:text-base text-white/90 max-w-2xl leading-relaxed">
            {currentCategory?.subtitle ||
              'সারা দেশে ফ্রি হোম ডেলিভারি ও পণ্য হাতে পেয়ে যাচাই করে পেমেন্ট। প্রতিটি পণ্যে থাকছে দীর্ঘস্থায়ী কাঠামো ও সার্ভিস ওয়ারেন্টি।'}
          </p>
        </div>
      </section>

      {/* Toolbar: Filters (left), Centered Underlined H2, Showing X of Y (right) + Quick Category Chips */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 items-center gap-4 pb-5 border-b border-[#E5E7EB] mb-5">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E5E7EB] rounded-lg text-xs sm:text-sm font-medium text-[#111111] hover:border-[#E05A2B] hover:text-[#E05A2B] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
            </button>
          </div>

          <div className="hidden sm:flex justify-center">
            <h2 className="text-base lg:text-lg font-semibold text-[#111111] border-b-2 border-[#E05A2B] pb-1">
              {currentCategory ? currentCategory.name : 'Collection'}
            </h2>
          </div>

          <div className="text-right text-xs sm:text-sm text-[#555B66] tabular-nums">
            Showing {displayedProducts.length} of {filteredProducts.length} products
          </div>
        </div>

        {/* Interactive Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-7 scrollbar-hide">
          <button
            type="button"
            onClick={() => setSelectedCategories([])}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategories.length === 0
                ? 'bg-[#E05A2B] text-white border-[#E05A2B]'
                : 'bg-white text-[#555B66] border-[#E5E7EB] hover:border-[#E05A2B] hover:text-[#111111]'
            }`}
          >
            All Items
          </button>
          {state.categories
            .filter((c) => c.isVisible)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((cat) => {
              const isSelected = selectedCategories.includes(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.slug)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#E05A2B] text-white border-[#E05A2B]'
                      : 'bg-white text-[#555B66] border-[#E5E7EB] hover:border-[#E05A2B] hover:text-[#111111]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
        </div>

        {/* Product Grid: 3-col desktop / 2-col mobile */}
        {displayedProducts.length === 0 ? (
          <div className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-2xl p-12 text-center space-y-3">
            <p className="text-base font-semibold text-[#111111]">No matching products found</p>
            <p className="text-sm text-[#555B66]">
              Try adjusting your price range, category, or search term.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2.5 bg-[#E05A2B] text-white text-xs font-semibold rounded-lg hover:bg-[#C84B20] transition-colors cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
              {displayedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {hasMoreProducts && (
              <div
                ref={loadMoreSentinelRef}
                aria-live="polite"
                className="mt-8 min-h-[40px] flex items-center justify-center"
              >
                {isAppending && (
                  <div className="inline-flex items-center gap-2 text-xs text-[#555B66]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E05A2B]" />
                    <span>Loading more furniture...</span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Full-Height Slide-In Filter & Sort Drawer (Zero Background Scroll + Back Button Support) */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 flex justify-end overscroll-contain">
          <button
            type="button"
            aria-label="Close filter drawer"
            onClick={closeFilterDrawer}
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px] touch-none animate-overlay-fade"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Filter and sort products"
            className="relative z-10 w-[86%] max-w-sm bg-white text-[#111111] h-full flex flex-col shadow-2xl overscroll-contain animate-drawer-right"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB] shrink-0">
              <h2 className="text-base font-semibold">Filters &amp; Sort</h2>
              <button
                type="button"
                onClick={closeFilterDrawer}
                aria-label="Close filters"
                className="p-2 -mr-1.5 text-[#555B66] hover:text-[#111111] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-6">
              {/* Sort */}
              <div>
                <label
                  htmlFor="shop-sort-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#555B66] mb-2"
                >
                  Sort By
                </label>
                <select
                  id="shop-sort-select"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg outline-none focus:border-[#111111]"
                >
                  <option value="default">Default Featured</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              {/* Price Range Slider */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold uppercase tracking-wider text-[#555B66]">
                    Max Price (BDT)
                  </span>
                  <span className="font-bold text-[#111111] tabular-nums">
                    Up to {formatBDT(maxPrice)}
                  </span>
                </div>
                  <input
                    type="range"
                    min={3000}
                    max={catalogMaxPrice}
                    step={500}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    aria-label="Maximum price in BDT"
                    className="w-full accent-[#E05A2B]"
                  />
                  <div className="flex justify-between text-[11px] text-[#555B66] mt-1 tabular-nums">
                    <span>৳3,000</span>
                    <span>{formatBDT(catalogMaxPrice)}</span>
                  </div>
                </div>

                {/* Categories */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#555B66] mb-2.5">
                    Categories
                  </p>
                  <div className="space-y-2">
                    {state.categories
                      .filter((c) => c.isVisible)
                      .map((cat) => (
                        <label
                          key={cat.id}
                          className="flex items-center justify-between gap-2 text-sm cursor-pointer py-1"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={selectedCategories.includes(cat.slug)}
                              onChange={() => toggleCategory(cat.slug)}
                              className="w-4 h-4 accent-[#E05A2B] rounded"
                            />
                            <span>{cat.name}</span>
                          </span>
                          <span className="text-xs text-[#555B66]">{cat.banglaLabel}</span>
                        </label>
                      ))}
                  </div>
                </div>

                {/* Stock Filter */}
                <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-2 border-t border-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-4 h-4 accent-[#E05A2B]"
                  />
                  <span>In Stock Only</span>
                </label>
              </div>

              <div className="p-4 sm:p-5 border-t border-[#E5E7EB] bg-white shrink-0 flex gap-3">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="flex-1 py-2.5 border border-[#E5E7EB] text-xs font-semibold text-[#555B66] rounded-xl hover:text-[#111111] cursor-pointer"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={closeFilterDrawer}
                  className="flex-1 py-2.5 bg-[#E05A2B] text-white text-xs font-semibold rounded-xl hover:bg-[#C84B20] transition-colors cursor-pointer"
                >
                  Show {filteredProducts.length} Items
                </button>
              </div>
          </aside>
        </div>
      )}
    </main>
  );
}
