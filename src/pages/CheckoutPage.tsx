import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck, Tag, Truck } from 'lucide-react';
import { GoogleGIcon } from '../components/GoogleAuthModal';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { Link, useRouter } from '../context/RouterContext';
import { BD_LOCATIONS, getDistrictsForDivision, getUpazilasForDistrict } from '../data/bdLocations';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';

export function CheckoutPage() {
  const {
    state,
    cartTotals,
    appliedCouponCode,
    setAppliedCouponCode,
    placeOrder,
    customerUser,
    setIsAuthModalOpen,
  } = useCms();
  const { navigate } = useRouter();

  const [customerName, setCustomerName] = useState(customerUser?.name || '');
  const [phone, setPhone] = useState(customerUser?.phone || '');
  const [division, setDivision] = useState(customerUser?.division || 'Dhaka');
  const [district, setDistrict] = useState(customerUser?.district || 'Dhaka');
  const [upazila, setUpazila] = useState(customerUser?.upazila || 'Jatrabari');
  const [address, setAddress] = useState(customerUser?.address || '');
  const [note, setNote] = useState('');
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [couponDraft, setCouponDraft] = useState(appliedCouponCode);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (customerUser) {
      setCustomerName((prev) => prev || customerUser.name || '');
      setPhone((prev) => prev || customerUser.phone || '');
      if (customerUser.division) setDivision(customerUser.division);
      if (customerUser.district) setDistrict(customerUser.district);
      if (customerUser.upazila) setUpazila(customerUser.upazila);
      setAddress((prev) => prev || customerUser.address || '');
    }
  }, [customerUser]);

  const districts = useMemo(() => getDistrictsForDivision(division), [division]);
  const upazilas = useMemo(
    () => getUpazilasForDistrict(division, district),
    [division, district]
  );

  const handleDivisionChange = (nextDiv: string) => {
    setDivision(nextDiv);
    const nextDistricts = getDistrictsForDivision(nextDiv);
    const firstDist = nextDistricts[0] || '';
    setDistrict(firstDist);
    const nextUpazilas = getUpazilasForDistrict(nextDiv, firstDist);
    setUpazila(nextUpazilas[0] || '');
  };

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist);
    const nextUpazilas = getUpazilasForDistrict(division, nextDist);
    setUpazila(nextUpazilas[0] || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerUser) {
      setIsAuthModalOpen(true);
      setFormError('অর্ডার কনফার্ম করার জন্য Google দিয়ে সাইন ইন করা বাধ্যতামূলক।');
      return;
    }

    if (customerName.trim().length < 2) {
      setFormError('অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।');
      return;
    }
    if (address.trim().length < 6) {
      setFormError('অনুগ্রহ করে বাসা/রোড নম্বরসহ বিস্তারিত ঠিকানা লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await placeOrder({
        customerName,
        phone,
        division,
        district,
        upazila,
        address,
        note,
        honeypot: websiteTrap,
      });

      if (!res.ok || !res.order) {
        setFormError(res.error || 'অর্ডার সম্পন্ন করা যায়নি।');
        return;
      }

      navigate(`/order-success/${res.order.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="pt-20 lg:pt-24 pb-16">
      <SeoHead
        title={`Verified COD Checkout | ${state.settings.brandName}`}
        description="Complete your verified Cash on Delivery order with Free Home Delivery across all 64 districts of Bangladesh."
        canonicalPath="/checkout"
      />

      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
            নিরাপদ ক্যাশ অন ডেলিভারি চেকআউট
          </h1>
          <p className="text-sm text-[#555B66] mt-1">
            সারা দেশে ফ্রি হোম ডেলিভারি (৳0) · {state.settings.codPolicyShort}
          </p>
        </div>

        {cartTotals.items.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center space-y-3">
            <p className="text-base font-semibold">আপনার কার্টে কোনো পণ্য নেই</p>
            <Link
              to="/shop"
              className="inline-block px-6 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-xl"
            >
              Shop Furniture
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Zone (7 cols): Mandatory Google Gate OR Delivery Form */}
            <div className="lg:col-span-7 space-y-5">
              {!customerUser ? (
                <div className="bg-white border-2 border-[#111111] rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Google Sign-In Required</span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-lg sm:text-xl font-semibold text-[#111111]">
                      অর্ডার সম্পন্ন করতে Google দিয়ে সাইন ইন করুন
                    </h2>
                    <p className="text-xs sm:text-sm text-[#555B66] leading-relaxed">
                      নিরাপত্তা ও আসল অর্ডার নিশ্চিত করতে আমাদের ওয়েবসাইটে অর্ডার করার আগে ভেরিফায়েড Google অ্যাকাউন্ট দিয়ে লগইন করা বাধ্যতামূলক। আপনার কার্টের পণ্যগুলো সংরক্ষিত আছে।
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(true)}
                    className="w-full py-3.5 px-5 bg-[#111111] hover:bg-[#E05A2B] text-white text-sm sm:text-base font-semibold rounded-xl flex items-center justify-center gap-3 transition-colors cursor-pointer"
                  >
                    <span className="bg-white p-1 rounded-full flex items-center justify-center">
                      <GoogleGIcon className="w-4 h-4" />
                    </span>
                    <span>Sign in with Google to Continue</span>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-8 space-y-5"
                >
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        Signed in with Google: <b>{customerUser.email}</b>
                      </span>
                    </span>
                    <Link to="/account" className="underline font-semibold">
                      My Orders →
                    </Link>
                  </div>

                  <h2 className="text-base font-semibold text-[#111111] pb-3 border-b border-[#E5E7EB]">
                    ডেলিভারি তথ্য (Free Home Delivery Across Bangladesh)
                  </h2>

                  {/* Hidden Honeypot Anti-Bot Field */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="company-website-hp">Leave blank</label>
                    <input
                      id="company-website-hp"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={websiteTrap}
                      onChange={(e) => setWebsiteTrap(e.target.value)}
                    />
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="co-name" className="block text-xs font-semibold text-[#111111] mb-1.5">
                        আপনার নাম (Full Name) *
                      </label>
                      <input
                        id="co-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Mahmudul Hasan"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label htmlFor="co-phone" className="block text-xs font-semibold text-[#111111] mb-1.5">
                        মোবাইল নম্বর (BD Mobile) *
                      </label>
                      <input
                        id="co-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111] font-mono-tabular"
                      />
                    </div>
                  </div>

                  {/* 8 Divisions -> 64 Districts -> Upazila */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="co-division" className="block text-xs font-semibold text-[#111111] mb-1.5">
                        বিভাগ (Division) *
                      </label>
                      <select
                        id="co-division"
                        value={division}
                        onChange={(e) => handleDivisionChange(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      >
                        {BD_LOCATIONS.map((d) => (
                          <option key={d.division} value={d.division}>
                            {d.division}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="co-district" className="block text-xs font-semibold text-[#111111] mb-1.5">
                        জেলা (District) *
                      </label>
                      <select
                        id="co-district"
                        value={district}
                        onChange={(e) => handleDistrictChange(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      >
                        {districts.map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="co-upazila" className="block text-xs font-semibold text-[#111111] mb-1.5">
                        থানা / উপজেলা *
                      </label>
                      <select
                        id="co-upazila"
                        value={upazila}
                        onChange={(e) => setUpazila(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      >
                        {upazilas.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="co-address" className="block text-xs font-semibold text-[#111111] mb-1.5">
                      বিস্তারিত ঠিকানা (House, Road, Flat / Area) *
                    </label>
                    <textarea
                      id="co-address"
                      rows={2}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="বাসা নম্বর, রোড, ফ্ল্যাট ও নিকটস্থ পরিচিত জায়গার নাম লিখুন..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label htmlFor="co-note" className="block text-xs font-semibold text-[#111111] mb-1.5">
                      অর্ডার নোট (Optional)
                    </label>
                    <input
                      id="co-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="যেমন: বিকাল ৪টার পর ডেলিভারি করলে ভালো হয়"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                    />
                  </div>

                  {/* COD Payment Method Box */}
                  <div className="p-4 rounded-xl bg-[#F8F9FA] border border-[#111111]/20 flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[#E05A2B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-[#111111]">
                        Cash on Delivery (পণ্য হাতে পেয়ে যাচাই করে পেমেন্ট)
                      </p>
                      <p className="text-xs text-[#555B66] mt-0.5">
                        সারা দেশে ৬৪ জেলায় হোম ডেলিভারি চার্জ সম্পূর্ণ ফ্রি (৳0)। ডেলিভারির সময় পণ্য চেক করে মূল্য পরিশোধ করবেন।
                      </p>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 bg-[#E05A2B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#C84B20] disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
                  >
                    {submitting
                      ? 'অর্ডার প্রসেস হচ্ছে...'
                      : `অর্ডার কনফার্ম করুন — ${formatBDT(cartTotals.totalBdt)} (COD · Free Delivery)`}
                  </button>
                </form>
              )}
            </div>

            {/* Right Order Summary (5 cols) */}
            <aside className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-7 space-y-5 lg:sticky lg:top-24">
              <h2 className="text-base font-semibold text-[#111111] pb-3 border-b border-[#E5E7EB]">
                Order Summary
              </h2>

              <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                {cartTotals.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantName || 'std'}`}
                    className="flex items-center gap-3"
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F8F9FA] shrink-0">
                      <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#111111] line-clamp-1">{item.name}</p>
                      <p className="text-xs text-[#555B66]">
                        {item.variantName ? `${item.variantName} · ` : ''}Qty: {item.quantity}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">
                      {formatBDT(item.lineTotalBdt)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Promo Code */}
              <div className="pt-3 border-t border-[#E5E7EB] space-y-1.5">
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center border border-[#E5E7EB] rounded-lg px-3 py-2 bg-[#F8F9FA]/50">
                    <Tag className="w-3.5 h-3.5 text-[#555B66] mr-2 shrink-0" />
                    <input
                      type="text"
                      value={couponDraft}
                      onChange={(e) => setCouponDraft(e.target.value.toUpperCase())}
                      placeholder="Promo code (e.g. ANGAN500)"
                      aria-label="Checkout promo code"
                      className="w-full text-xs bg-transparent outline-none uppercase font-mono-tabular"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedCouponCode(couponDraft.trim().toUpperCase())}
                    className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#E05A2B] cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {cartTotals.appliedCoupon && (
                  <p className="text-xs text-emerald-700">
                    Applied <b>{cartTotals.appliedCoupon.code}</b> (-{formatBDT(cartTotals.discountBdt)})
                  </p>
                )}
                {cartTotals.couponError && (
                  <p className="text-xs text-red-600">{cartTotals.couponError}</p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-2 text-sm pt-3 border-t border-[#E5E7EB]">
                <div className="flex justify-between text-[#555B66]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatBDT(cartTotals.subtotalBdt)}</span>
                </div>
                {cartTotals.discountBdt > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo Discount</span>
                    <span className="tabular-nums">-{formatBDT(cartTotals.discountBdt)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#555B66]">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#E05A2B]" />
                    Delivery (All 64 Districts)
                  </span>
                  <span className="text-emerald-700 font-semibold">৳0 (Free)</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#111111] pt-2.5 border-t border-[#E5E7EB]">
                  <span>Total Payable on Delivery</span>
                  <span className="tabular-nums">{formatBDT(cartTotals.totalBdt)}</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
