import React, { useState } from 'react';
import { CheckCircle2, Package, Phone, Search, Truck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { normalizeBdPhone } from '../utils/antifraud';
import { formatBDT } from '../utils/commerce';
import {
  isSupabaseConfigured,
  supabaseTrackOrderPublic,
  type PublicOrderTrackingRow,
} from '../utils/supabaseAdapter';

const STATUS_STEPS = ['Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered'] as const;

export function TrackOrderPage() {
  const { state, backendStatus } = useCms();
  const { search } = useRouter();
  const params = new URLSearchParams(search);
  const initialId = params.get('id') || '';

  const [orderIdInput, setOrderIdInput] = useState(initialId);
  const [phoneInput, setPhoneInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<PublicOrderTrackingRow | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedId = orderIdInput.trim().toUpperCase();
    const normPhone = normalizeBdPhone(phoneInput);

    if (!trimmedId || !normPhone) {
      setTrackedOrder(null);
      setSearched(false);
      setErrorMsg('সঠিক Order ID এবং অর্ডারে ব্যবহৃত ১১ সংখ্যার মোবাইল নম্বর (01XXXXXXXXX) দিন।');
      return;
    }

    setLoading(true);
    setSearched(true);

    try {
      if (backendStatus.backendActive || (import.meta.env.PROD && !__ENABLE_DEMO_MODE__)) {
        const res = await fetch(
          `/api/orders/track?id=${encodeURIComponent(trimmedId)}&phone=${encodeURIComponent(normPhone)}`,
          { credentials: 'same-origin' }
        );
        const json = (await res.json()) as {
          ok?: boolean;
          order?: PublicOrderTrackingRow | null;
          error?: string;
        };
        if (!res.ok || !json.ok) {
          setErrorMsg(json.error || 'অর্ডার তথ্য যাচাই করা যায়নি।');
          setTrackedOrder(null);
        } else {
          setTrackedOrder(json.order ?? null);
        }
        return;
      }

      if (isSupabaseConfigured()) {
        const res = await supabaseTrackOrderPublic(trimmedId, normPhone);
        if (!res.ok) {
          setErrorMsg(res.error || 'অর্ডার তথ্য যাচাই করা যায়নি।');
          setTrackedOrder(null);
        } else {
          setTrackedOrder(res.order ?? null);
        }
        return;
      }

      // Preview fallback: strictly mirrors public.track_order_public(p_order_id, p_phone)
      // Requires BOTH Order ID AND normalized phone match, returning ONLY non-PII fields.
      const match = state.orders.find(
        (o) =>
          o.id.toUpperCase() === trimmedId &&
          normalizeBdPhone(o.phone) === normPhone
      );
      setTrackedOrder(
        match
          ? {
              id: match.id,
              status: match.status,
              courier_partner: match.courierPartner ?? null,
              courier_tracking_id: match.courierTrackingId ?? null,
              created_at: match.createdAt,
              total_bdt: match.totalBdt,
            }
          : null
      );
    } finally {
      setLoading(false);
    }
  };

  const stepIndex = trackedOrder
    ? STATUS_STEPS.indexOf(trackedOrder.status as (typeof STATUS_STEPS)[number])
    : -1;

  return (
    <main className="pt-20 lg:pt-24 pb-16">
      <SeoHead
        title={`Track Your Order | ${state.settings.brandName}`}
        description="Track your CHAIR ANGAN furniture delivery securely using your Order ID and mobile number."
        canonicalPath="/track-order"
      />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
            অর্ডার ট্র্যাক করুন (Track Order)
          </h1>
          <p className="text-sm text-[#555B66]">
            নিরাপত্তার স্বার্থে আপনার Order ID এবং অর্ডারে ব্যবহৃত মোবাইল নম্বর—উভয়টি দিন।
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
              <Search className="w-4 h-4 text-[#555B66] mr-2.5 shrink-0" />
              <input
                type="text"
                required
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="Order ID (e.g. CA-261202)"
                aria-label="Order ID"
                className="w-full text-sm bg-transparent outline-none font-mono-tabular"
              />
            </div>

            <div className="flex items-center bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
              <Phone className="w-4 h-4 text-[#555B66] mr-2.5 shrink-0" />
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Mobile (e.g. 01819445566)"
                aria-label="Mobile number used on order"
                className="w-full text-sm bg-transparent outline-none font-mono-tabular"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#111111] text-white text-sm font-semibold rounded-xl hover:bg-[#E05A2B] transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'যাচাই হচ্ছে...' : 'স্ট্যাটাস দেখুন'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            {errorMsg}
          </div>
        )}

        {searched && !loading && !errorMsg && !trackedOrder && (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-2">
            <Package className="w-8 h-8 text-[#555B66]/50 mx-auto" />
            <p className="text-sm font-semibold text-[#111111]">
              প্রদত্ত Order ID এবং মোবাইল নম্বরের সাথে কোনো অর্ডার মেলেনি
            </p>
            <p className="text-xs text-[#555B66]">
              সঠিক Order ID ও মোবাইল নম্বর যাচাই করে আবার চেষ্টা করুন, অথবা কল করুন {state.settings.phone}।
            </p>
          </div>
        )}

        {trackedOrder && (
          <article className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
              <div>
                <span className="font-mono-tabular text-xs text-[#555B66]">ORDER ID</span>
                <h2 className="text-lg font-bold text-[#111111] font-mono-tabular">
                  {trackedOrder.id}
                </h2>
                <p className="text-xs text-[#555B66] mt-0.5">
                  Placed: {new Date(trackedOrder.created_at).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 rounded-lg bg-[#111111] text-white text-xs font-semibold">
                  {trackedOrder.status}
                </span>
                <p className="text-sm font-bold text-[#111111] mt-1.5 tabular-nums">
                  {formatBDT(trackedOrder.total_bdt)} (COD)
                </p>
              </div>
            </div>

            {/* Progress Steps */}
            {stepIndex >= 0 ? (
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {STATUS_STEPS.map((step, idx) => {
                  const reached = idx <= stepIndex;
                  return (
                    <div key={step} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full ${
                          reached ? 'bg-[#E05A2B]' : 'bg-[#E5E7EB]'
                        }`}
                      />
                      <div className="flex items-center justify-center gap-1">
                        {reached && <CheckCircle2 className="w-3 h-3 text-[#E05A2B] hidden sm:inline" />}
                        <span
                          className={`text-[10px] sm:text-xs font-medium ${
                            reached ? 'text-[#111111]' : 'text-[#555B66]/70'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                Current Status: <b>{trackedOrder.status}</b>
              </div>
            )}

            {/* Courier Info */}
            {trackedOrder.courier_partner && (
              <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-[#111111]">
                  <Truck className="w-4 h-4 text-[#E05A2B]" />
                  Courier: {trackedOrder.courier_partner}
                </span>
                {trackedOrder.courier_tracking_id && (
                  <span className="font-mono-tabular text-[#111111] font-semibold">
                    Tracking: {trackedOrder.courier_tracking_id}
                  </span>
                )}
              </div>
            )}
          </article>
        )}
      </div>
    </main>
  );
}
