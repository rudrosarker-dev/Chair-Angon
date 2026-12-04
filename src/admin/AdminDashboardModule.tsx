import { useMemo } from 'react';
import { AlertTriangle, Clock, Eye, Package, ShoppingBag, TrendingUp } from 'lucide-react';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';

const FUNNEL_STEPS = [
  'PageView',
  'ViewContent',
  'Search',
  'AddToCart',
  'InitiateCheckout',
  'Purchase',
] as const;

export function AdminDashboardModule({
  onJumpToModule,
}: {
  onJumpToModule: (tab: string) => void;
}) {
  const { state } = useCms();

  const metrics = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const todaysOrders = state.orders.filter((o) => o.createdAt.startsWith(todayKey)).length;
    const totalRevenue = state.orders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
      .reduce((sum, o) => sum + o.totalBdt, 0);
    const pendingOrders = state.orders.filter((o) => o.status === 'Pending').length;
    const flaggedOrders = state.orders.filter((o) => o.riskLevel === 'High Risk').length;
    const activeProducts = state.products.filter((p) => p.status === 'active').length;
    const totalPageViews = state.analyticsEvents.filter((e) => e.eventName === 'PageView').length;
    const dwellEvents = state.analyticsEvents.filter((e) => e.dwellSeconds > 0);
    const avgDwell =
      dwellEvents.length > 0
        ? Math.round(dwellEvents.reduce((s, e) => s + e.dwellSeconds, 0) / dwellEvents.length)
        : 0;

    return {
      todaysOrders,
      totalRevenue,
      pendingOrders,
      flaggedOrders,
      activeProducts,
      totalPageViews,
      avgDwell,
    };
  }, [state.orders, state.products, state.analyticsEvents]);

  // 6-Step Conversion Funnel
  const funnelCounts = useMemo(() => {
    const counts = FUNNEL_STEPS.map((step) => ({
      step,
      count: state.analyticsEvents.filter((e) => e.eventName === step).length,
    }));
    const maxVal = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({ ...c, pct: Math.round((c.count / maxVal) * 100) }));
  }, [state.analyticsEvents]);

  // Traffic & AI Search Attribution
  const attribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of state.analyticsEvents) {
      map.set(ev.referrerSource, (map.get(ev.referrerSource) || 0) + 1);
    }
    const aiSources = new Set(['ChatGPT', 'Perplexity', 'Gemini', 'Claude', 'Copilot']);
    const list = Array.from(map.entries())
      .map(([source, count]) => ({ source, count, isAi: aiSources.has(source) }))
      .sort((a, b) => b.count - a.count);
    const total = Math.max(1, list.reduce((s, i) => s + i.count, 0));
    return list.map((i) => ({ ...i, share: Math.round((i.count / total) * 100) }));
  }, [state.analyticsEvents]);

  // Page Engagement Table
  const engagementRows = useMemo(() => {
    const byPath = new Map<
      string,
      { views: number; dwellSum: number; maxScroll: number }
    >();
    for (const ev of state.analyticsEvents) {
      const cur = byPath.get(ev.pagePath) || { views: 0, dwellSum: 0, maxScroll: 0 };
      cur.views += 1;
      cur.dwellSum += ev.dwellSeconds;
      cur.maxScroll = Math.max(cur.maxScroll, ev.scrollDepth);
      byPath.set(ev.pagePath, cur);
    }
    return Array.from(byPath.entries())
      .map(([path, d]) => ({
        path,
        views: d.views,
        avgDwell: Math.round(d.dwellSum / Math.max(1, d.views)),
        maxScroll: d.maxScroll,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 7);
  }, [state.analyticsEvents]);

  // Visual Sales Trend by Order
  const trendBars = useMemo(() => {
    const recent = [...state.orders].slice(0, 6).reverse();
    const maxTotal = Math.max(1, ...recent.map((o) => o.totalBdt));
    return recent.map((o) => ({
      label: o.id.replace('CA-', '#'),
      total: o.totalBdt,
      heightPct: Math.max(14, Math.round((o.totalBdt / maxTotal) * 100)),
      status: o.status,
    }));
  }, [state.orders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#111111]">Executive Dashboard</h1>
          <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
            Live storefront revenue, fake-order alerts, conversion funnel, and AI search referrals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToModule('orders')}
          className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          Review Pending Orders ({metrics.pendingOrders})
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-3">
        {[
          { label: "Today's Orders", value: String(metrics.todaysOrders), icon: ShoppingBag, tone: 'text-[#111111]' },
          { label: 'Total Revenue', value: formatBDT(metrics.totalRevenue), icon: TrendingUp, tone: 'text-[#111111]' },
          { label: 'Pending Orders', value: String(metrics.pendingOrders), icon: Clock, tone: 'text-amber-700' },
          { label: 'Flagged Orders', value: String(metrics.flaggedOrders), icon: AlertTriangle, tone: 'text-red-700' },
          { label: 'Active Products', value: String(metrics.activeProducts), icon: Package, tone: 'text-[#111111]' },
          { label: 'Page Views', value: String(metrics.totalPageViews), icon: Eye, tone: 'text-[#111111]' },
          { label: 'Avg. Dwell Time', value: `${metrics.avgDwell}s`, icon: Clock, tone: 'text-[#E05A2B]' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-[#555B66]">
                <span className="text-[11px] font-medium leading-tight">{kpi.label}</span>
                <Icon className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className={`text-lg sm:text-xl font-bold tabular-nums ${kpi.tone}`}>{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* Sales Trend & 6-Step Conversion Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Visual Sales & Order Trend */}
        <div className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">Recent Order Value Trend (BDT)</h2>
            <span className="text-xs text-[#555B66] tabular-nums">{state.orders.length} total orders</span>
          </div>
          <div className="h-48 flex items-end justify-between gap-3 pt-4 border-b border-[#E5E7EB]">
            {trendBars.map((bar) => (
              <div key={bar.label} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[10px] font-mono-tabular text-[#555B66]">
                  {formatBDT(bar.total)}
                </span>
                <div
                  className="w-full max-w-[44px] rounded-t-lg bg-[#111111] hover:bg-[#E05A2B] transition-colors"
                  style={{ height: `${bar.heightPct}%` }}
                  title={`${bar.label}: ${formatBDT(bar.total)} (${bar.status})`}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[11px] font-mono-tabular text-[#555B66]">
            {trendBars.map((bar) => (
              <span key={bar.label} className="flex-1 text-center">
                {bar.label}
              </span>
            ))}
          </div>
        </div>

        {/* 6-Step E-Commerce Conversion Funnel */}
        <div className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">6-Step Conversion Funnel</h2>
            <span className="text-xs text-[#555B66]">PageView → Purchase</span>
          </div>
          <div className="space-y-3">
            {funnelCounts.map((row) => (
              <div key={row.step} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#111111]">{row.step}</span>
                  <span className="font-mono-tabular text-[#555B66]">{row.count} events</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#F8F9FA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E05A2B] transition-all"
                    style={{ width: `${Math.max(6, row.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Traffic & AI Search Attribution + Live Page Engagement Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111111]">
              Traffic &amp; AI Search Attribution (GEO)
            </h2>
            <p className="text-xs text-[#555B66] mt-0.5">
              Tracks Direct, Paid Ads, Google, plus ChatGPT, Perplexity, Gemini, Claude &amp; Copilot.
            </p>
          </div>
          <div className="space-y-2.5">
            {attribution.map((item) => (
              <div
                key={item.source}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-[#E5E7EB]/60 last:border-0 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-[#111111]">{item.source}</span>
                  {item.isAi && (
                    <span className="text-[10px] font-semibold text-[#E05A2B] uppercase tracking-wider">
                      AI Search
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[#555B66]">{item.count} hits</span>
                  <span className="font-semibold text-[#111111] w-9 text-right">{item.share}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4 overflow-x-auto">
          <h2 className="text-sm font-semibold text-[#111111]">Live Page Engagement</h2>
          <table className="w-full text-xs min-w-[460px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-left text-[#555B66]">
                <th className="pb-2.5 font-semibold">Page Path</th>
                <th className="pb-2.5 font-semibold text-right">Events / Views</th>
                <th className="pb-2.5 font-semibold text-right">Avg. Dwell</th>
                <th className="pb-2.5 font-semibold text-right">Max Scroll</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]/60">
              {engagementRows.map((row) => (
                <tr key={row.path} className="hover:bg-[#F8F9FA]/50">
                  <td className="py-2.5 font-mono-tabular text-[#111111]">{row.path}</td>
                  <td className="py-2.5 text-right tabular-nums font-medium">{row.views}</td>
                  <td className="py-2.5 text-right tabular-nums text-[#555B66]">{row.avgDwell}s</td>
                  <td className="py-2.5 text-right tabular-nums text-[#E05A2B] font-medium">
                    {row.maxScroll}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
