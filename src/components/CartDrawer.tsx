import React, { useCallback, useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { useOverlayBehavior } from '../utils/useOverlayBehavior';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    state,
    isCartOpen,
    setIsCartOpen,
    cartTotals,
    updateCartQty,
    removeFromCart,
    appliedCouponCode,
    setAppliedCouponCode,
    trackEvent,
  } = useCms();
  const { navigate } = useRouter();
  const [couponDraft, setCouponDraft] = useState(appliedCouponCode);
  const closeCart = useCallback(() => {
    setIsCartOpen(false);
  }, [setIsCartOpen]);

  useOverlayBehavior(isCartOpen, closeCart);

  if (!isCartOpen) return null;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedCouponCode(couponDraft.trim().toUpperCase());
  };

  const handleCheckout = () => {
    trackEvent('InitiateCheckout', {
      pagePath: '/checkout',
      valueBdt: cartTotals.totalBdt,
    });
    setIsCartOpen(false);
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end overscroll-contain">
      <button
        type="button"
        aria-label="Close cart drawer"
        onClick={closeCart}
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px] touch-none animate-overlay-fade"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Cart"
        className="relative w-full max-w-md bg-[#F8F9FA] text-[#111111] h-full flex flex-col shadow-2xl z-10 overscroll-contain animate-drawer-right"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#111111]" />
            <h2 className="text-base font-semibold">
              Your Cart ({cartTotals.items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close cart"
            className="p-1.5 rounded-lg text-[#555B66] hover:text-[#111111] hover:bg-[#F8F9FA]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Delivery Callout */}
        <div className="px-5 py-2.5 bg-[#111111] text-white text-xs flex items-center gap-2">
          <Truck className="w-4 h-4 text-[#FF9B76] shrink-0" />
          <span>{state.settings.freeDeliveryPolicyShort} (৳0 Delivery Charge)</span>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {cartTotals.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-[#555B66]/40 mb-3" />
              <p className="text-sm font-medium text-[#111111]">আপনার কার্ট এখন খালি</p>
              <p className="text-xs text-[#555B66] mt-1 mb-5">
                পছন্দের চেয়ার বা সোফা যোগ করে ক্যাশ অন ডেলিভারিতে অর্ডার করুন।
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/shop');
                }}
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#E05A2B] transition-colors"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            cartTotals.items.map((item) => {
              const rawCart = state.products.find((p) => p.id === item.productId);
              const matchedVariant = rawCart?.variants.find((v) => v.name === item.variantName);
              return (
                <div
                  key={`${item.productId}-${item.variantName || 'std'}`}
                  className="flex gap-3.5 bg-white p-3.5 rounded-xl border border-[#E5E7EB]"
                >
                  <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#F8F9FA]">
                    <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#111111] leading-snug line-clamp-2">
                        {item.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, matchedVariant?.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-[#555B66] hover:text-red-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {item.variantName && (
                      <p className="text-xs text-[#555B66] mt-0.5">{item.variantName}</p>
                    )}
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-[#E5E7EB] rounded-lg bg-[#F8F9FA]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.name}`}
                          onClick={() =>
                            updateCartQty(item.productId, matchedVariant?.id, item.quantity - 1)
                          }
                          className="p-1.5 text-[#111111] hover:bg-white rounded-l-lg"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.name}`}
                          onClick={() =>
                            updateCartQty(item.productId, matchedVariant?.id, item.quantity + 1)
                          }
                          className="p-1.5 text-[#111111] hover:bg-white rounded-r-lg"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatBDT(item.lineTotalBdt)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Totals & Coupon */}
        {cartTotals.items.length > 0 && (
          <div className="bg-white border-t border-[#E5E7EB] p-5 space-y-4">
            <form onSubmit={handleApplyCoupon} className="space-y-1.5">
              <div className="flex gap-2">
                <div className="flex-1 flex items-center border border-[#E5E7EB] rounded-lg px-3 py-2 bg-[#F8F9FA]/50">
                  <Tag className="w-3.5 h-3.5 text-[#555B66] mr-2 shrink-0" />
                  <input
                    type="text"
                    value={couponDraft}
                    onChange={(e) => setCouponDraft(e.target.value.toUpperCase())}
                    placeholder="Promo code (e.g. ANGAN500)"
                    aria-label="Promo or coupon code"
                    className="w-full text-xs bg-transparent outline-none uppercase font-mono-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#E05A2B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {cartTotals.appliedCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-700">
                  <span>
                    Coupon <b>{cartTotals.appliedCoupon.code}</b> applied (-{formatBDT(cartTotals.discountBdt)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCouponDraft('');
                      setAppliedCouponCode('');
                    }}
                    className="underline text-[#555B66]"
                  >
                    Remove
                  </button>
                </div>
              )}
              {cartTotals.couponError && (
                <p className="text-xs text-red-600">{cartTotals.couponError}</p>
              )}
            </form>

            <div className="space-y-1.5 text-sm border-t border-[#E5E7EB] pt-3">
              <div className="flex justify-between text-[#555B66]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBDT(cartTotals.subtotalBdt)}</span>
              </div>
              {cartTotals.discountBdt > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon Discount</span>
                  <span className="tabular-nums">-{formatBDT(cartTotals.discountBdt)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#555B66]">
                <span>Home Delivery</span>
                <span className="text-emerald-700 font-medium">৳0 (Free)</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#111111] pt-1.5 border-t border-[#E5E7EB]">
                <span>Total (Cash on Delivery)</span>
                <span className="tabular-nums">{formatBDT(cartTotals.totalBdt)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full py-3.5 bg-[#E05A2B] text-white text-sm font-semibold rounded-xl hover:bg-[#C84B20] transition-colors cursor-pointer"
            >
              অর্ডার কনফার্ম করুন (COD Checkout)
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
