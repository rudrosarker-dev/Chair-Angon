import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  LogOut,
  MapPin,
  Package,
  Printer,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { GoogleGIcon } from '../components/GoogleAuthModal';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { Link } from '../context/RouterContext';
import { BD_LOCATIONS, getDistrictsForDivision, getUpazilasForDistrict } from '../data/bdLocations';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { downloadOrderInvoice, printOrderInvoice } from '../utils/invoice';

export function AccountPage() {
  const {
    state,
    customerUser,
    customerOrders,
    setIsAuthModalOpen,
    updateCustomerProfile,
    signOutCustomer,
  } = useCms();

  const [name, setName] = useState(customerUser?.name || '');
  const [phone, setPhone] = useState(customerUser?.phone || '');
  const [division, setDivision] = useState(customerUser?.division || 'Dhaka');
  const [district, setDistrict] = useState(customerUser?.district || 'Dhaka');
  const [upazila, setUpazila] = useState(customerUser?.upazila || 'Jatrabari');
  const [address, setAddress] = useState(customerUser?.address || '');
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    if (customerUser) {
      setName(customerUser.name || '');
      setPhone(customerUser.phone || '');
      setDivision(customerUser.division || 'Dhaka');
      setDistrict(customerUser.district || 'Dhaka');
      setUpazila(customerUser.upazila || 'Jatrabari');
      setAddress(customerUser.address || '');
    }
  }, [customerUser]);

  const districts = useMemo(() => getDistrictsForDivision(division), [division]);
  const upazilas = useMemo(() => getUpazilasForDistrict(division, district), [division, district]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCustomerProfile({
      name: name.trim(),
      phone: phone.trim(),
      division,
      district,
      upazila,
      address: address.trim(),
    });
    setSavedMsg(true);
    window.setTimeout(() => setSavedMsg(false), 3000);
  };

  if (!customerUser) {
    return (
      <main className="pt-24 pb-20 px-4">
        <SeoHead
          title={`My Account | ${state.settings.brandName}`}
          description="Sign in with Google to view your CHAIR ANGAN orders and saved delivery address."
          canonicalPath="/account"
        />
        <div className="max-w-md mx-auto bg-white border border-[#E5E7EB] rounded-2xl p-7 sm:p-9 text-center space-y-5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#F8F9FA] border border-[#E5E7EB] mx-auto flex items-center justify-center">
            <GoogleGIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#111111]">
              আপনার অ্যাকাউন্টে সাইন ইন করুন
            </h1>
            <p className="text-xs sm:text-sm text-[#555B66] leading-relaxed">
              অর্ডার হিস্ট্রি, লাইভ কুরিয়ার ট্র্যাকিং ও ফ্রি হোম ডেলিভারি ঠিকানা ম্যানেজ করতে Google দিয়ে লগইন করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="w-full py-3 px-5 bg-[#111111] hover:bg-[#E05A2B] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            <span className="bg-white p-1 rounded-full flex items-center justify-center">
              <GoogleGIcon className="w-4 h-4" />
            </span>
            <span>Sign in with Google</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="pt-20 lg:pt-24 pb-16">
      <SeoHead
        title={`My Account & Orders | ${state.settings.brandName}`}
        description="Manage your verified Google account, delivery address, and CHAIR ANGAN orders."
        canonicalPath="/account"
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
        {/* Top Verified Account Header */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {customerUser.avatarUrl ? (
              <img
                src={customerUser.avatarUrl}
                alt={customerUser.name}
                className="w-12 h-12 rounded-full object-cover border border-[#E5E7EB]"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#111111] text-white font-semibold flex items-center justify-center text-lg">
                {customerUser.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold text-[#111111]">
                  {customerUser.name}
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Google Verified</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#555B66]">{customerUser.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <Link
              to="/shop"
              className="px-4 py-2 bg-[#F8F9FA] border border-[#E5E7EB] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111]"
            >
              Continue Shopping
            </Link>
            <button
              type="button"
              onClick={signOutCustomer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-200 text-red-700 text-xs font-semibold rounded-xl hover:bg-red-50 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Saved Delivery Profile (5 cols) */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2 pb-2 border-b border-[#E5E7EB]">
              <MapPin className="w-4 h-4 text-[#E05A2B]" />
              <h2 className="text-sm font-semibold text-[#111111]">
                Saved Free-Delivery Address
              </h2>
            </div>

            {savedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>আপনার ডেলিভারি তথ্য সেভ করা হয়েছে।</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">
                BD Mobile Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl font-mono-tabular"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                  Division
                </label>
                <select
                  value={division}
                  onChange={(e) => {
                    const div = e.target.value;
                    setDivision(div);
                    const dList = getDistrictsForDivision(div);
                    const firstD = dList[0] || '';
                    setDistrict(firstD);
                    setUpazila(getUpazilasForDistrict(div, firstD)[0] || '');
                  }}
                  className="w-full px-2 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                >
                  {BD_LOCATIONS.map((d) => (
                    <option key={d.division} value={d.division}>
                      {d.division}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                  District
                </label>
                <select
                  value={district}
                  onChange={(e) => {
                    const dist = e.target.value;
                    setDistrict(dist);
                    setUpazila(getUpazilasForDistrict(division, dist)[0] || '');
                  }}
                  className="w-full px-2 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                >
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                  Upazila
                </label>
                <select
                  value={upazila}
                  onChange={(e) => setUpazila(e.target.value)}
                  className="w-full px-2 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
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
              <label className="block text-xs font-semibold text-[#111111] mb-1">
                House / Road / Detailed Address
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="বাসা নম্বর, রোড, এলাকা..."
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#111111] hover:bg-[#E05A2B] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Save Delivery Profile
            </button>
          </form>

          {/* My Orders List (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#E05A2B]" />
                <h2 className="text-sm font-semibold text-[#111111]">
                  My Orders ({customerOrders.length})
                </h2>
              </div>
              <span className="text-xs text-emerald-700 font-medium">
                সারা দেশে ডেলিভারি চার্জ ৳0 (ফ্রি)
              </span>
            </div>

            {customerOrders.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[#555B66]">আপনার এই অ্যাকাউন্টে এখনো কোনো অর্ডার নেই।</p>
                <Link
                  to="/shop"
                  className="inline-block px-5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl"
                >
                  Browse Chairs &amp; Sofas
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {customerOrders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-[#E5E7EB] rounded-2xl p-4 space-y-3 bg-[#F8F9FA]/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular text-sm font-bold text-[#111111]">
                          {order.id}
                        </span>
                        <span className="mx-2 text-[#555B66]">·</span>
                        <span className="text-xs text-[#555B66]">
                          {new Date(order.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#111111] text-white">
                        {order.status}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-3 text-xs">
                          <div className="w-11 h-11 rounded-lg overflow-hidden bg-white border border-[#E5E7EB] shrink-0">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-[#111111] truncate">{item.name}</p>
                            <p className="text-[#555B66]">
                              {item.variantName ? `${item.variantName} · ` : ''}Qty: {item.quantity}
                            </p>
                          </div>
                          <span className="font-semibold tabular-nums">
                            {formatBDT(item.lineTotalBdt)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.courierPartner && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
                        <Truck className="w-4 h-4 shrink-0" />
                        <span>
                          Courier: <b>{order.courierPartner}</b> · Tracking ID:{' '}
                          <b className="font-mono-tabular">{order.courierTrackingId}</b>
                        </span>
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="text-[#555B66]">Total Payable (COD · Free Delivery): </span>
                        <b className="text-sm text-[#111111] tabular-nums">
                          {formatBDT(order.totalBdt)}
                        </b>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => printOrderInvoice(order, state.settings)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-[#E5E7EB] text-xs font-medium rounded-lg hover:border-[#111111] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadOrderInvoice(order, state.settings)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-[#E5E7EB] text-xs font-medium rounded-lg hover:border-[#111111] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
