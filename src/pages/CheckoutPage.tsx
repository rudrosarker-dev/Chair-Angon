import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Tag, Truck } from 'lucide-react';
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
    triggerGoogleSignIn,
    pushToast,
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

  const showValidationError = (msg: string) => {
    setFormError(msg);
    pushToast(msg, 'error');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!customerUser) {
      triggerGoogleSignIn('/checkout');
      return;
    }

    if (customerName.trim().length < 2) {
      showValidationError('অনুগ্রহ করে আপনার নাম লিখুন।');
      return;
    }
    const cleanDigits = phone.replace(/\D/g, '');
    const normalizedPhone =
      cleanDigits.startsWith('8801') && cleanDigits.length === 13
        ? cleanDigits.slice(2)
        : cleanDigits;
    if (!/^01[3-9]\d{8}$/.test(normalizedPhone)) {
      showValidationError('সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (address.trim().length < 6) {
      showValidationError('বাসা/রোড বা এলাকার বিস্তারিত ঠিকানা লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await placeOrder({
        customerName,
        phone: normalizedPhone,
        division,
        district,
        upazila,
        address,
        note,
        honeypot: websiteTrap,
      });

      if (!res.ok || !res.order) {
        const errMsg = res.error || 'অর্ডার সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।';
        setFormError(errMsg);
        pushToast(errMsg, 'error');
        return;
      }

      navigate(`/order-success/${res.order.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="pt-16 lg:pt-24 pb-12">
      <SeoHead
        title={`Checkout | ${state.settings.brandName}`}
        description="Complete your Cash on Delivery order with Free Home Delivery across all 64 districts of Bangladesh."
        canonicalPath="/checkout"
      />

      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="mb-4 sm:mb-6 pt-3 sm:pt-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-[#111111]">চেকআউট</h1>
          <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
            সারা দেশে ফ্রি হোম ডেলিভারি · পণ্য হাতে পেয়ে পেমেন্ট
          </p>
        </div>

        {cartTotals.items.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm sm:text-base font-semibold">আপনার কার্টে কোনো পণ্য নেই</p>
            <Link
              to="/shop"
              className="inline-block px-5 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-xl"
            >
              পণ্য দেখুন
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
            {/* Left Zone (7 cols): Sign-in Prompt OR Compact Delivery Form */}
            <div className="lg:col-span-7">
              {!customerUser ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-7 space-y-4 shadow-xs">
                  <div className="space-y-1">
                    <h2 className="text-base sm:text-lg font-semibold text-[#111111]">
                      অর্ডার করতে সাইন ইন করুন
                    </h2>
                    <p className="text-xs sm:text-sm text-[#555B66] leading-relaxed">
                      অর্ডার কনফার্ম ও ট্র্যাক করতে আপনার Google অ্যাকাউন্ট দিয়ে এগিয়ে যান।
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerGoogleSignIn('/checkout')}
                    className="w-full py-3 px-4 bg-[#111111] hover:bg-[#E05A2B] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <span className="bg-white p-1 rounded-full flex items-center justify-center">
                      <GoogleGIcon className="w-4 h-4" />
                    </span>
                    <span>Continue with Google</span>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-3.5"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E5E7EB]">
                    <h2 className="text-sm sm:text-base font-semibold text-[#111111]">
                      ডেলিভারি ঠিকানা
                    </h2>
                    <span className="text-[11px] font-medium text-emerald-700">
                      ফ্রি ডেলিভারি (৳0)
                    </span>
                  </div>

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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="co-name" className="block text-xs font-medium text-[#111111] mb-1">
                        নাম *
                      </label>
                      <input
                        id="co-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="আপনার নাম"
                        className="w-full px-3 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label htmlFor="co-phone" className="block text-xs font-medium text-[#111111] mb-1">
                        মোবাইল নম্বর *
                      </label>
                      <input
                        id="co-phone"
                        type="tel"
                        inputMode="numeric"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full px-3 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111] font-mono-tabular"
                      />
                    </div>
                  </div>

                  {/* Compact 2-col on mobile, 3-col on sm+ */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                    <div>
                      <label htmlFor="co-division" className="block text-xs font-medium text-[#111111] mb-1">
                        বিভাগ *
                      </label>
                      <select
                        id="co-division"
                        value={division}
                        onChange={(e) => handleDivisionChange(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      >
                        {BD_LOCATIONS.map((d) => (
                          <option key={d.division} value={d.division}>
                            {d.division}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="co-district" className="block text-xs font-medium text-[#111111] mb-1">
                        জেলা *
                      </label>
                      <select
                        id="co-district"
                        value={district}
                        onChange={(e) => handleDistrictChange(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                      >
                        {districts.map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label htmlFor="co-upazila" className="block text-xs font-medium text-[#111111] mb-1">
                        থানা / উপজেলা *
                      </label>
                      <select
                        id="co-upazila"
                        value={upazila}
                        onChange={(e) => setUpazila(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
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
                    <label htmlFor="co-address" className="block text-xs font-medium text-[#111111] mb-1">
                      বিস্তারিত ঠিকানা *
                    </label>
                    <textarea
                      id="co-address"
                      rows={2}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="বাসা নম্বর, রোড, এলাকা..."
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111] resize-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="co-note" className="block text-xs font-medium text-[#555B66] mb-1">
                      নোট (ঐচ্ছিক)
                    </label>
                    <input
                      id="co-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="ডেলিভারি সংক্রান্ত নির্দেশনা থাকলে লিখুন"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                    />
                  </div>

                  {/* Compact 1-line COD summary strip */}
                  <div className="px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between text-xs text-[#111111]">
                    <span className="font-medium">ক্যাশ অন ডেলিভারি (পণ্য চেক করে পেমেন্ট)</span>
                    <span className="font-semibold text-emerald-700 shrink-0 ml-2">ডেলিভারি ৳0</span>
                  </div>

                  {/* Inline Error directly above Submit Button so mobile users never miss it */}
                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-[#E05A2B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#C84B20] disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
                  >
                    {submitting
                      ? 'অর্ডার প্রসেস হচ্ছে...'
                      : `অর্ডার কনফার্ম করুন · ${formatBDT(cartTotals.totalBdt)}`}
                  </button>
                </form>
              )}
            </div>

            {/* Right Order Summary (5 cols) */}
            <aside className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-4 lg:sticky lg:top-24">
              <h2 className="text-sm sm:text-base font-semibold text-[#111111] pb-2.5 border-b border-[#E5E7EB]">
                অর্ডার সামারি ({cartTotals.items.length})
              </h2>

              <div className="space-y-3 max-h-[240px] overflow-y-auto pr-1">
                {cartTotals.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantName || 'std'}`}
                    className="flex items-center gap-3"
                  >
                    <div className="w-13 h-13 rounded-lg overflow-hidden bg-[#F8F9FA] shrink-0">
                      <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-[#111111] line-clamp-1">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#555B66]">
                        {item.variantName ? `${item.variantName} · ` : ''}Qty: {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs sm:text-sm font-semibold tabular-nums">
                      {formatBDT(item.lineTotalBdt)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Promo Code */}
              <div className="pt-2.5 border-t border-[#E5E7EB] space-y-1.5">
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 bg-[#F8F9FA]/50">
                    <Tag className="w-3.5 h-3.5 text-[#555B66] mr-2 shrink-0" />
                    <input
                      type="text"
                      value={couponDraft}
                      onChange={(e) => setCouponDraft(e.target.value.toUpperCase())}
                      placeholder="কুপন কোড"
                      aria-label="Checkout promo code"
                      className="w-full text-xs bg-transparent outline-none uppercase font-mono-tabular"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedCouponCode(couponDraft.trim().toUpperCase())}
                    className="px-3.5 py-1.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#E05A2B] cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {cartTotals.appliedCoupon && (
                  <p className="text-xs text-emerald-700">
                    কুপন যুক্ত হয়েছে: <b>{cartTotals.appliedCoupon.code}</b> (-{formatBDT(cartTotals.discountBdt)})
                  </p>
                )}
                {cartTotals.couponError && (
                  <p className="text-xs text-red-600">{cartTotals.couponError}</p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-1.5 text-xs sm:text-sm pt-2.5 border-t border-[#E5E7EB]">
                <div className="flex justify-between text-[#555B66]">
                  <span>সাবটোটাল</span>
                  <span className="tabular-nums">{formatBDT(cartTotals.subtotalBdt)}</span>
                </div>
                {cartTotals.discountBdt > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>ডিসকাউন্ট</span>
                    <span className="tabular-nums">-{formatBDT(cartTotals.discountBdt)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#555B66]">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#E05A2B]" />
                    হোম ডেলিভারি
                  </span>
                  <span className="text-emerald-700 font-semibold">ফ্রি (৳0)</span>
                </div>
                <div className="flex justify-between text-sm sm:text-base font-bold text-[#111111] pt-2 border-t border-[#E5E7EB]">
                  <span>সর্বমোট</span>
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
