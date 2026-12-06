import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  FileEdit,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Navigation,
  Package,
  Palette,
  Settings,
  ShoppingCart,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { SeoHead } from '../components/SeoHead';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { useOverlayBehavior } from '../utils/useOverlayBehavior';
import { AdminLogin } from './AdminLogin';

// Lazy-load each Admin tab so mobile/desktop Admin loads instantaneously
const AdminDashboardModule = lazy(() =>
  import('./AdminDashboardModule').then((m) => ({ default: m.AdminDashboardModule }))
);
const AdminOrdersModule = lazy(() =>
  import('./AdminOrdersModule').then((m) => ({ default: m.AdminOrdersModule }))
);
const AdminProductsModule = lazy(() =>
  import('./AdminProductsModule').then((m) => ({ default: m.AdminProductsModule }))
);
const AdminCouponsModule = lazy(() =>
  import('./AdminCouponsNavModule').then((m) => ({ default: m.AdminCouponsModule }))
);
const AdminNavigationModule = lazy(() =>
  import('./AdminCouponsNavModule').then((m) => ({ default: m.AdminNavigationModule }))
);
const AdminContentBuilderModule = lazy(() =>
  import('./AdminContentBuilderModule').then((m) => ({ default: m.AdminContentBuilderModule }))
);
const AdminMediaModule = lazy(() =>
  import('./AdminMediaThemeCustomersModule').then((m) => ({ default: m.AdminMediaModule }))
);
const AdminThemeModule = lazy(() =>
  import('./AdminMediaThemeCustomersModule').then((m) => ({ default: m.AdminThemeModule }))
);
const AdminCustomersModule = lazy(() =>
  import('./AdminMediaThemeCustomersModule').then((m) => ({ default: m.AdminCustomersModule }))
);
const AdminMarketingModule = lazy(() =>
  import('./AdminMarketingSettingsModule').then((m) => ({ default: m.AdminMarketingModule }))
);
const AdminSettingsModule = lazy(() =>
  import('./AdminMarketingSettingsModule').then((m) => ({ default: m.AdminSettingsModule }))
);

type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'coupons'
  | 'navigation'
  | 'content'
  | 'media'
  | 'theme'
  | 'customers'
  | 'marketing'
  | 'settings';

export function AdminLayout() {
  const { isAdminAuthenticated, setAdminSession, state, pushToast, adminJumpTarget } = useCms();
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const closeAdminSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  useOverlayBehavior(mobileSidebarOpen, closeAdminSidebar);

  useEffect(() => {
    if (adminJumpTarget) {
      setActiveTab(adminJumpTarget.tab);
    }
  }, [adminJumpTarget]);

  // Admin idle timeout: 30 min without activity -> auto logout (server also
  // enforces this via the token's activity claim). While active, ping
  // /api/auth/me every ~5 min so the server refreshes the activity claim.
  const idleLogoutRef = useRef(false);
  useEffect(() => {
    if (!isAdminAuthenticated) return;
    idleLogoutRef.current = false;
    const IDLE_MS = 30 * 60 * 1000;
    const PING_MS = 5 * 60 * 1000;
    let lastActivity = Date.now();
    let lastPing = Date.now();
    const markActive = () => {
      lastActivity = Date.now();
    };
    const logoutIdle = () => {
      if (idleLogoutRef.current) return;
      idleLogoutRef.current = true;
      try {
        window.sessionStorage.setItem('chair_angan_admin_idle_logout', '1');
      } catch {
        // ignore
      }
      setAdminSession(null); // clears server cookie via /api/auth/logout
      pushToast('৩০ মিনিট নিষ্ক্রিয় থাকায় admin থেকে auto logout হয়েছে', 'info');
    };
    const check = () => {
      const now = Date.now();
      if (now - lastActivity >= IDLE_MS) {
        logoutIdle();
        return;
      }
      if (now - lastPing >= PING_MS && lastActivity > lastPing) {
        lastPing = now;
        void fetch('/api/auth/me', { credentials: 'same-origin' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j: { user?: { role?: string } | null } | null) => {
            if (j && (!j.user || j.user.role !== 'admin')) logoutIdle();
          })
          .catch(() => undefined);
      }
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'wheel'];
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 15_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
  }, [isAdminAuthenticated, pushToast, setAdminSession]);

  if (!isAdminAuthenticated) {
    return (
      <>
        <SeoHead
          title={`Admin Login | ${state.settings.brandName}`}
          description="CHAIR ANGAN Editorial CMS Administration"
          canonicalPath="/admin"
        />
        <AdminLogin />
      </>
    );
  }

  const pendingOrdersCount = state.orders.filter((o) => o.status === 'Pending').length;
  const unreadMessagesCount = state.contactMessages.filter((m) => !m.isRead).length;

  const navItems: {
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders & Courier', icon: ShoppingCart, badge: pendingOrdersCount },
    { id: 'products', label: 'Products & Categories', icon: Package },
    { id: 'coupons', label: 'Coupons & Promos', icon: Tag },
    { id: 'navigation', label: 'Navigation & Menus', icon: Navigation },
    { id: 'content', label: 'Site Content Builder', icon: FileEdit },
    { id: 'media', label: 'Media Library', icon: ImageIcon },
    { id: 'theme', label: 'Theme & Brand Colors', icon: Palette },
    { id: 'customers', label: 'Customers & Inbox', icon: Users, badge: unreadMessagesCount },
    { id: 'marketing', label: 'Marketing, SEO & GEO', icon: BarChart3 },
    { id: 'settings', label: 'Settings Hub', icon: Settings },
  ];

  const handleSignOut = () => {
    setAdminSession(null);
    pushToast('Signed out of Admin CMS', 'info');
  };

  const renderSidebarBody = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#E5E7EB]">
      {/* Top Brand */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-[#E5E7EB] shrink-0">
        <BrandLogo brandName={state.settings.brandName} compact />
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close admin menu"
          className="lg:hidden p-1.5 text-[#555B66]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Nav Items */}
      <nav aria-label="Admin Modules" className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#111111] text-white'
                  : 'text-[#555B66] hover:bg-[#F8F9FA] hover:text-[#111111]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                    isActive ? 'bg-[#E05A2B] text-white' : 'bg-[#F8F9FA] text-[#111111]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pinned Bottom Actions */}
      <div className="p-3 border-t border-[#E5E7EB] space-y-2 shrink-0 bg-[#F8F9FA]/50">
        <Link
          to="/"
          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#E5E7EB] text-[#111111] text-xs font-semibold hover:border-[#111111] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View Live Storefront</span>
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-[#555B66] text-xs font-medium hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111111] flex">
      <SeoHead
        title={`Admin CMS | ${state.settings.brandName}`}
        description="CHAIR ANGAN Editorial CMS Workspace"
        canonicalPath="/admin"
      />

      {/* Desktop Fixed Left Sidebar (sticky top-0 h-screen) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print overscroll-contain">
          <button
            type="button"
            aria-label="Close admin sidebar overlay"
            onClick={closeAdminSidebar}
            className="fixed inset-0 bg-black/45 touch-none animate-overlay-fade"
          />
          <aside className="relative z-10 w-64 h-full shadow-2xl animate-drawer-left overscroll-contain">
            {renderSidebarBody()}
          </aside>
        </div>
      )}

      {/* Right Workspace Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Admin Top Bar */}
        <div className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-[#E5E7EB] px-4 flex items-center justify-between no-print">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open admin sidebar"
            className="p-2 -ml-2 text-[#111111]"
          >
            <MenuIcon className="w-5 h-5" />
          </button>
          <span className="text-xs font-semibold tracking-wider uppercase">
            {navItems.find((n) => n.id === activeTab)?.label}
          </span>
          <Link to="/" className="text-xs font-medium text-[#E05A2B]">
            Store →
          </Link>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Suspense
            fallback={
              <div className="py-20 flex items-center justify-center">
                <div className="w-6 h-6 rounded-full border-2 border-[#E5E7EB] border-t-[#111111] animate-spin" />
              </div>
            }
          >
            {activeTab === 'dashboard' && (
              <AdminDashboardModule onJumpToModule={(t) => setActiveTab(t as AdminTab)} />
            )}
            {activeTab === 'orders' && <AdminOrdersModule />}
            {activeTab === 'products' && <AdminProductsModule />}
            {activeTab === 'coupons' && <AdminCouponsModule />}
            {activeTab === 'navigation' && <AdminNavigationModule />}
            {activeTab === 'content' && <AdminContentBuilderModule />}
            {activeTab === 'media' && <AdminMediaModule />}
            {activeTab === 'theme' && <AdminThemeModule />}
            {activeTab === 'customers' && <AdminCustomersModule />}
            {activeTab === 'marketing' && <AdminMarketingModule />}
            {activeTab === 'settings' && <AdminSettingsModule />}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
