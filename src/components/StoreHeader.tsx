import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { BrandLogo } from './BrandLogo';
import { GoogleGIcon } from './GoogleAuthModal';

export function StoreHeader() {
  const {
    state,
    cartCount,
    setIsCartOpen,
    trackEvent,
    customerUser,
    setIsAuthModalOpen,
  } = useCms();
  const { pathname, navigate } = useRouter();
  const isHome = pathname === '/';

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setCatDropdownOpen(false);
  }, [pathname]);

  const isTransparent = isHome && !scrolled && !mobileMenuOpen && !searchOpen;
  const headerNavItems = state.navigation
    .filter((item) => item.location === 'header' && item.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const visibleCategories = state.categories
    .filter((c) => c.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    trackEvent('Search', { pagePath: `/shop?q=${encodeURIComponent(q)}` });
    setSearchOpen(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
          isTransparent
            ? 'bg-gradient-to-b from-black/50 via-black/25 to-transparent text-white border-b border-transparent'
            : 'bg-white/95 backdrop-blur-md text-[#111111] border-b border-[#E5E7EB]'
        }`}
      >
        {/* Desktop 3-Column Dead-Center Layout */}
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 h-16 lg:h-[74px] hidden lg:grid grid-cols-[1fr_auto_1fr] items-center gap-8">
          {/* Left Zone: Brand Logo */}
          <div className="flex items-center justify-start">
            <Link to="/" ariaLabel={`${state.settings.brandName} Home`}>
              <BrandLogo brandName={state.settings.brandName} inverted={isTransparent} />
            </Link>
          </div>

          {/* Center Zone: Dead-Center Dynamic Navigation (strict hover-only single underline) */}
          <nav aria-label="Primary Navigation" className="flex items-center justify-center gap-7">
            {headerNavItems.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : !item.isDropdown && pathname === item.href;

              const customStyle: React.CSSProperties = {
                fontWeight: item.style?.bold ? 700 : isActive ? 600 : 500,
                fontStyle: item.style?.italic ? 'italic' : undefined,
                color: !isTransparent && item.style?.color ? item.style.color : undefined,
              };

              if (item.isDropdown) {
                return (
                  <div
                    key={item.id}
                    className="relative py-2"
                    onMouseEnter={() => setCatDropdownOpen(true)}
                    onMouseLeave={() => setCatDropdownOpen(false)}
                  >
                    <button
                      type="button"
                      aria-expanded={catDropdownOpen}
                      aria-haspopup="menu"
                      onClick={() => setCatDropdownOpen((v) => !v)}
                      style={customStyle}
                      className={`nav-hover-underline inline-flex items-center gap-1 text-[13.5px] tracking-[0.02em] whitespace-nowrap shrink-0 cursor-pointer transition-opacity ${
                        pathname.startsWith('/category/') ? 'opacity-100 font-semibold' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    {catDropdownOpen && (
                      <div
                        role="menu"
                        className="absolute left-1/2 -translate-x-1/2 top-full pt-2 w-56 z-50"
                      >
                        <div className="bg-white text-[#111111] border border-[#E5E7EB] rounded-lg shadow-lg py-2">
                          {visibleCategories.map((cat) => (
                            <Link
                              key={cat.id}
                              to={`/category/${cat.slug}`}
                              className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-[#F8F9FA] transition-colors"
                            >
                              <span className="font-medium">{cat.name}</span>
                              <span className="text-xs text-[#555B66]">{cat.banglaLabel}</span>
                            </Link>
                          ))}
                          {item.subItems
                            ?.filter((s) => s.isVisible)
                            .map((sub) => (
                              <Link
                                key={sub.id}
                                to={sub.href}
                                className="block px-4 py-2.5 text-sm hover:bg-[#F8F9FA] transition-colors"
                              >
                                {sub.label}
                              </Link>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.id}
                  to={item.href}
                  style={customStyle}
                  className={`nav-hover-underline text-[13.5px] tracking-[0.02em] whitespace-nowrap shrink-0 transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Zone: Expandable Search + Cart */}
          <div className="flex items-center justify-end gap-3">
            {searchOpen ? (
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center bg-white text-[#111111] border border-[#E5E7EB] rounded-full px-3.5 py-1.5 w-64 transition-all"
              >
                <Search className="w-4 h-4 text-[#555B66] shrink-0 mr-2" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sofa, boss chair..."
                  aria-label="Search products"
                  className="w-full text-xs bg-transparent outline-none placeholder:text-[#555B66]/70"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="p-0.5 text-[#555B66] hover:text-[#111111]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Open product search"
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  isTransparent ? 'hover:bg-white/15' : 'hover:bg-[#111111]/5'
                }`}
              >
                <Search className="w-[18px] h-[18px]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className={`relative p-2 rounded-full transition-colors cursor-pointer ${
                isTransparent ? 'hover:bg-white/15' : 'hover:bg-[#111111]/5'
              }`}
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E05A2B] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {customerUser ? (
              <Link
                to="/account"
                ariaLabel="My Account and Orders"
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  isTransparent
                    ? 'bg-white/20 text-white hover:bg-white/30'
                    : 'bg-[#F8F9FA] text-[#111111] border border-[#E5E7EB] hover:border-[#111111]'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-[#E05A2B] text-white text-[11px] font-bold flex items-center justify-center">
                  {customerUser.name.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[96px] truncate">{customerUser.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  isTransparent
                    ? 'bg-white text-[#111111] hover:bg-white/90'
                    : 'bg-[#111111] text-white hover:bg-[#E05A2B]'
                }`}
              >
                <span className="bg-white p-0.5 rounded-full flex items-center justify-center">
                  <GoogleGIcon className="w-3 h-3" />
                </span>
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Compact Header (< lg) */}
        <div className="lg:hidden flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-2 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/" ariaLabel={`${state.settings.brandName} Home`}>
              <BrandLogo brandName={state.settings.brandName} inverted={isTransparent} compact />
            </Link>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Toggle product search"
              className="p-2 rounded-lg"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="relative p-2 rounded-lg"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E05A2B] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
            {customerUser ? (
              <Link
                to="/account"
                ariaLabel="My Account"
                className="w-7 h-7 rounded-full bg-[#E05A2B] text-white text-xs font-bold flex items-center justify-center"
              >
                {customerUser.name.charAt(0).toUpperCase()}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                aria-label="Sign in with Google"
                className="p-2 rounded-lg"
              >
                <User className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Bar Dropdown */}
        {searchOpen && (
          <div className="lg:hidden bg-white text-[#111111] border-t border-[#E5E7EB] px-4 py-2.5">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="flex-1 flex items-center bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg px-3 py-2">
                <Search className="w-4 h-4 text-[#555B66] mr-2 shrink-0" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="খুঁজুন: Sofa, Boss Chair, Mesh..."
                  aria-label="Search products"
                  className="w-full text-sm bg-transparent outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 bg-[#E05A2B] hover:bg-[#C84B20] text-white text-xs font-semibold rounded-lg whitespace-nowrap transition-colors"
              >
                Search
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation drawer backdrop"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <aside className="relative w-[82%] max-w-xs bg-white text-[#111111] h-full flex flex-col shadow-2xl z-10">
            <div className="flex items-center justify-between px-5 h-14 border-b border-[#E5E7EB]">
              <BrandLogo brandName={state.settings.brandName} compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 -mr-2 text-[#555B66]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 px-5 space-y-1">
              {headerNavItems.map((item) => {
                if (item.isDropdown) {
                  return (
                    <div key={item.id} className="py-2">
                      <div className="text-xs font-semibold tracking-wider text-[#555B66] uppercase mb-2">
                        {item.label}
                      </div>
                      <div className="pl-3 space-y-1 border-l border-[#E5E7EB]">
                        {visibleCategories.map((cat) => (
                          <Link
                            key={cat.id}
                            to={`/category/${cat.slug}`}
                            className="flex items-center justify-between py-2 text-sm text-[#111111]"
                          >
                            <span>{cat.name}</span>
                            <span className="text-xs text-[#555B66]">{cat.banglaLabel}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                }
                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    className={`block py-2.5 text-[15px] border-b border-[#E5E7EB]/60 ${
                      pathname === item.href ? 'font-semibold text-[#111111]' : 'text-[#111111]/85'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="p-5 border-t border-[#E5E7EB] bg-white/70 text-xs text-[#555B66] space-y-2.5">
              {customerUser ? (
                <Link
                  to="/account"
                  className="w-full py-2 px-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-[#111111] font-semibold flex items-center justify-between"
                >
                  <span className="truncate">{customerUser.name}</span>
                  <span className="text-[#E05A2B]">My Orders →</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsAuthModalOpen(true);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#111111] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="bg-white p-0.5 rounded-full flex items-center justify-center">
                    <GoogleGIcon className="w-3.5 h-3.5" />
                  </span>
                  <span>Sign in with Google</span>
                </button>
              )}
              <p className="font-medium text-[#111111]">{state.settings.freeDeliveryPolicyShort}</p>
              <p>{state.settings.phone}</p>
              <p>{state.settings.address}</p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
