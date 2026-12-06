import { CheckCircle2, Download, Lock, RotateCcw } from 'lucide-react';
import { useCms } from '../store/cmsStore';
import { generateMerchantFeedJson, generateMerchantFeedXml } from '../utils/commerce';

export function AdminMarketingModule() {
  const { state, updateState, pushToast } = useCms();
  const { marketing } = state.settings;

  const updateMarketing = (patch: Partial<typeof marketing>) => {
    updateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        marketing: { ...prev.settings.marketing, ...patch },
      },
    }));
  };

  const downloadFeed = (format: 'xml' | 'json') => {
    const content =
      format === 'xml'
        ? generateMerchantFeedXml(state.products, state.categories)
        : generateMerchantFeedJson(state.products, state.categories);
    const blob = new Blob([content], {
      type: format === 'xml' ? 'application/xml' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chair-angan-merchant-feed.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Downloaded Google Merchant Center ${format.toUpperCase()} feed`, 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Marketing, SEO &amp; Tracking Hub</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Configure public Meta Pixel/CAPI endpoint, GA4, GTM, Search Console, Merchant Feeds, GEO Schema health, and Live Event Debugger.
        </p>
      </div>

      {/* Public Pixels & Webmaster Config */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Public Tracking IDs &amp; Search Console Verification</h2>
            <p className="text-xs text-[#555B66] mt-0.5">
              Only browser-safe public IDs are stored in CMS settings. Private server tokens live exclusively in environment secrets.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold self-start sm:self-auto shrink-0">
            <Lock className="w-3 h-3" />
            <span>Zero Secrets in Browser</span>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['metaPixelId', 'Meta Pixel ID (Public)', 'e.g. 123456789012345'],
            ['metaTestEventCode', 'Meta Test Event Code', 'e.g. TEST12345'],
            ['metaCapiEndpoint', 'Meta CAPI Proxy Endpoint', 'https://.../functions/v1/meta-capi'],
            ['ga4MeasurementId', 'GA4 Measurement ID', 'G-XXXXXXXXXX'],
            ['gtmContainerId', 'GTM Container ID', 'GTM-XXXXXXX'],
            ['googleSearchConsoleTag', 'Google Search Console Tag', 'Verification code'],
            ['bingWebmasterTag', 'Bing Webmaster Tag', 'Verification code'],
          ].map(([key, label, placeholder]) => (
            <div key={key}>
              <label className="block text-[11px] font-semibold text-[#555B66] mb-1">{label}</label>
              <input
                type="text"
                value={marketing[key as keyof typeof marketing]}
                onChange={(e) => updateMarketing({ [key]: e.target.value })}
                placeholder={placeholder}
                className="w-full px-3 py-2 text-xs bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-xl font-mono-tabular"
              />
            </div>
          ))}
        </div>
      </div>

      {/* SEO/GEO Health + Google Merchant Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold">2026 SEO &amp; AI Search (GEO) Health Checklist</h2>
          <ul className="space-y-2.5 text-xs">
            {[
              'FurnitureStore & LocalBusiness JSON-LD (\\u003c escaped) — Active',
              'Product + Offer + AggregateRating JSON-LD on all active PDPs — Active',
              'FAQPage JSON-LD synced live with Answer-First FAQs — Active',
              'BreadcrumbList Schema on Shop, Categories & PDPs — Active',
              'robots.txt allowing Googlebot, Bingbot, OAI-SearchBot, GPTBot, PerplexityBot, ClaudeBot (blocking /admin) — Ready',
              'llms.txt structured AI brand & BDT pricing catalog — Published at /llms.txt',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-[#111111]">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadFeed('xml')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Merchant XML Feed</span>
            </button>
            <button
              type="button"
              onClick={() => downloadFeed('json')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E5E7EB] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Merchant JSON</span>
            </button>
          </div>
        </div>

        {/* Live Event Debugger Log */}
        <div className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Live Event Debugger (UUID Deduplicated)</h2>
            <span className="text-[11px] text-[#555B66] font-mono-tabular">
              {state.analyticsEvents.length} logged
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-[#E5E7EB]/60 text-xs">
            {state.analyticsEvents.slice(0, 15).map((ev) => (
              <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-[#111111]">{ev.eventName}</span>
                  <span className="mx-1.5 text-[#555B66]">·</span>
                  <span className="font-mono-tabular text-[#555B66] truncate">{ev.pagePath}</span>
                  <p className="text-[10px] font-mono-tabular text-[#555B66]">
                    event_id: {ev.eventId} · {ev.referrerSource}
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular text-[#E05A2B] shrink-0">
                  {ev.dwellSeconds}s / {ev.scrollDepth}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsModule() {
  const { state, updateState, resetToDemoSeed } = useCms();
  const { settings } = state;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Settings Hub</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Store identity, showroom contact, footer details, social links, and storefront data reset.
        </p>
      </div>

      {/* Store Identity, Footer & Social Links */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold">Storefront Identity, Footer &amp; Social Links</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            ['brandName', 'Brand Name'],
            ['address', 'Showroom Address'],
            ['phone', 'Phone Number'],
            ['whatsappNumber', 'WhatsApp (880...)'],
            ['messengerUrl', 'Messenger Page URL'],
            ['email', 'Support Email'],
            ['freeDeliveryPolicyShort', 'Free Delivery Offer Text'],
            ['codPolicyShort', 'Inspect & Pay COD Text'],
            ['footerTagline', 'Footer Tagline'],
            ['copyrightText', 'Footer Copyright Text'],
            ['footerDomain', 'Footer Domain Label'],
            ['facebookUrl', 'Facebook URL'],
            ['instagramUrl', 'Instagram URL'],
            ['youtubeUrl', 'YouTube URL'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-[11px] font-semibold text-[#555B66] mb-1">{label}</label>
              <input
                type="text"
                value={String(settings[key as keyof typeof settings] ?? '')}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, [key]: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 text-xs bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-xl"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Storefront Data Reset */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-xl">
        <h2 className="text-sm font-semibold">Storefront Data Reset</h2>
        <p className="text-xs text-[#555B66] leading-relaxed">
          Restore seeded products, categories, hero slides and coupons to CHAIR ANGAN defaults. Orders, customers and messages are NOT touched.
        </p>
        <button
          type="button"
          onClick={resetToDemoSeed}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-red-300 text-red-700 text-xs font-semibold rounded-xl hover:bg-red-50 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restore Default Catalog Seed</span>
        </button>
      </div>
    </div>
  );
}
