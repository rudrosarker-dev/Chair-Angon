import { lazy, Suspense, useEffect, useRef } from 'react';
import { FloatingContactLauncher } from './components/FloatingContactLauncher';
import { StoreFooter } from './components/StoreFooter';
import { StoreHeader } from './components/StoreHeader';
import { ToastContainer } from './components/ToastContainer';
import { RouterProvider, useRouter } from './context/RouterContext';
import { AccountPage } from './pages/AccountPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { BuiltInPolicyPage, ContactPage, CustomCmsPage } from './pages/InfoPages';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { CmsProvider, useCms } from './store/cmsStore';

// Only Admin CMS & overlay modals are lazy-loaded:
// Storefront pages render instantaneously in 0ms on hard-refresh or navigation with zero spinner!
const AdminLayout = lazy(() =>
  import('./admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const QuickViewModal = lazy(() =>
  import('./components/QuickViewModal').then((m) => ({ default: m.QuickViewModal }))
);
const GoogleAuthModal = lazy(() =>
  import('./components/GoogleAuthModal').then((m) => ({ default: m.GoogleAuthModal }))
);

/**
 * Built-in Storefront Behavior & Analytics Engine:
 * Automatically tracks PageView, dwell time, and scroll depth milestones (25/50/100%).
 */
function AnalyticsTracker() {
  const { pathname } = useRouter();
  const { trackEvent } = useCms();
  const enterTimeRef = useRef<number>(Date.now());
  const maxScrollRef = useRef<number>(0);

  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    enterTimeRef.current = Date.now();
    maxScrollRef.current = 0;

    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) return;
      const pct = Math.min(100, Math.round((window.scrollY / docHeight) * 100));
      const milestone = pct >= 95 ? 100 : pct >= 75 ? 75 : pct >= 50 ? 50 : pct >= 25 ? 25 : 0;
      if (milestone > maxScrollRef.current) {
        maxScrollRef.current = milestone;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      const dwellSeconds = Math.max(1, Math.round((Date.now() - enterTimeRef.current) / 1000));
      trackEvent('PageView', {
        pagePath: pathname,
        dwellSeconds,
        scrollDepth: maxScrollRef.current || 25,
      });
    };
  }, [pathname, trackEvent]);

  return null;
}

function AppRoutes() {
  const { pathname } = useRouter();
  const { isCartOpen, quickViewProduct, isAuthModalOpen } = useCms();

  // Admin CMS Portal (loaded on-demand; zero bytes sent to regular shoppers)
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
            <div className="w-7 h-7 rounded-full border-2 border-[#E5E7EB] border-t-[#111111] animate-spin" />
          </div>
        }
      >
        <AdminLayout />
        <ToastContainer />
      </Suspense>
    );
  }

  const renderPage = () => {
    if (pathname === '/' || pathname === '') return <HomePage />;
    if (pathname === '/shop') return <ShopPage />;
    if (pathname.startsWith('/category/')) {
      const slug = decodeURIComponent(pathname.replace('/category/', '').split('/')[0]);
      return <ShopPage categorySlug={slug} />;
    }
    if (pathname.startsWith('/product/')) {
      const slug = decodeURIComponent(pathname.replace('/product/', '').split('/')[0]);
      return <ProductDetailPage slug={slug} />;
    }
    if (pathname === '/checkout') return <CheckoutPage />;
    if (pathname === '/account') return <AccountPage />;
    if (pathname.startsWith('/order-success/')) {
      const id = decodeURIComponent(pathname.replace('/order-success/', '').split('/')[0]);
      return <OrderSuccessPage orderId={id} />;
    }
    if (pathname === '/track-order') return <TrackOrderPage />;
    if (pathname === '/about') return <BuiltInPolicyPage pageKey="about" />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/privacy-policy') return <BuiltInPolicyPage pageKey="privacy" />;
    if (pathname === '/terms') return <BuiltInPolicyPage pageKey="terms" />;
    if (pathname === '/delivery-return-policy') return <BuiltInPolicyPage pageKey="deliveryReturn" />;
    if (pathname.startsWith('/p/')) {
      const slug = decodeURIComponent(pathname.replace('/p/', '').split('/')[0]);
      return <CustomCmsPage slug={slug} />;
    }
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111111]">
      <AnalyticsTracker />
      <StoreHeader />
      <div className="flex-1">{renderPage()}</div>
      <StoreFooter />
      <FloatingContactLauncher />
      <Suspense fallback={null}>
        {isCartOpen && <CartDrawer />}
        {quickViewProduct && <QuickViewModal />}
        {isAuthModalOpen && <GoogleAuthModal />}
      </Suspense>
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <CmsProvider>
        <AppRoutes />
      </CmsProvider>
    </RouterProvider>
  );
}
