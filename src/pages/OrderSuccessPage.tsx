import { CheckCircle2, Download, MessageCircle, Printer, Search } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { printOrderInvoice } from '../utils/invoice';

export function OrderSuccessPage({ orderId }: { orderId: string }) {
  const { state, customerOrders, pushToast } = useCms();
  const order =
    state.orders.find((o) => o.id === orderId) ||
    customerOrders.find((o) => o.id === orderId);

  if (!order) {
    return (
      <main className="pt-28 pb-20 px-4 text-center max-w-lg mx-auto bg-white">
        <h1 className="text-2xl font-semibold text-[#111111]">Order Not Found</h1>
        <p className="text-sm text-[#555B66] mt-2 mb-6">
          Check your order status using the Order Tracker.
        </p>
        <Link
          to="/track-order"
          className="inline-block px-6 py-2.5 bg-[#E05A2B] text-white text-sm font-semibold rounded-xl hover:bg-[#C84B20] transition-colors"
        >
          Track Order
        </Link>
      </main>
    );
  }

  const waNum = state.settings.whatsappNumber.replace(/\D/g, '') || '8801910048182';
  const waHref = `https://wa.me/${waNum}?text=${encodeURIComponent(
    `আসসালামু আলাইকুম CHAIR ANGAN, আমি অর্ডার করেছি। Order ID: ${order.id}, নাম: ${order.customerName}, মোট: ${formatBDT(order.totalBdt)}।`
  )}`;

  const handlePrintInvoice = () => {
    printOrderInvoice(order, state.settings);
    pushToast('Opening print-ready invoice...', 'info');
  };

  // Real server PDF: works in iPhone Safari + Messenger in-app browser,
  // where blob: downloads are blocked. Phone proves ownership like tracking.
  const invoicePdfHref = `/api/orders/${encodeURIComponent(order.id)}/invoice.pdf?phone=${encodeURIComponent(order.phone)}`;

  return (
    <main className="pt-24 sm:pt-28 pb-16 bg-white">
      <SeoHead
        title={`Order Confirmed ${order.id} | ${state.settings.brandName}`}
        description={`Order ${order.id} confirmed for Cash on Delivery.`}
        canonicalPath={`/order-success/${order.id}`}
      />

      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-10 space-y-6 shadow-xs">
          <div className="text-center space-y-2 pb-6 border-b border-[#E5E7EB]">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
              আপনার অর্ডারটি সফলভাবে গৃহীত হয়েছে!
            </h1>
            <p className="text-sm text-[#555B66]">
              আমাদের প্রতিনিধি শীঘ্রই কল করে আপনার অর্ডারটি কনফার্ম করবেন।
            </p>
            <div className="inline-block mt-2 px-4 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] font-mono-tabular text-sm font-semibold text-[#111111]">
              Order ID: {order.id}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#555B66] mb-1">
                Customer Details
              </p>
              <p className="font-semibold text-[#111111]">{order.customerName}</p>
              <p className="font-mono-tabular text-[#555B66]">{order.phone}</p>
              <p className="text-[#555B66] mt-1">
                {[order.address, order.upazila, order.district, order.division !== order.district ? order.division : '']
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#555B66] mb-1">
                Payment &amp; Delivery
              </p>
              <p className="font-semibold text-[#111111]">Cash on Delivery (Inspect &amp; Pay)</p>
              <p className="text-emerald-700 font-medium">Free Home Delivery (৳0)</p>
              <p className="text-xs text-[#555B66] mt-1">
                Date: {new Date(order.createdAt).toLocaleString('en-GB')}
              </p>
            </div>
          </div>

          <div className="border-y border-[#E5E7EB] py-4 space-y-2.5">
            {order.items.map((item, idx) => (
              <div key={`${item.sku}-${idx}`} className="flex justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-[#111111]">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="text-xs text-[#555B66]">
                    SKU: {item.sku} {item.variantName ? `· ${item.variantName}` : ''}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">{formatBDT(item.lineTotalBdt)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#555B66]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatBDT(order.subtotalBdt)}</span>
            </div>
            {order.discountBdt > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({order.couponCode})</span>
                <span className="tabular-nums">-{formatBDT(order.discountBdt)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#555B66]">
              <span>Delivery Fee</span>
              <span className="text-emerald-700 font-medium">৳0 (Free)</span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#111111] pt-2 border-t border-[#E5E7EB]">
              <span>Total COD Payable</span>
              <span className="tabular-nums">{formatBDT(order.totalBdt)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 no-print">
            <button
              type="button"
              onClick={handlePrintInvoice}
              className="py-2.5 px-4 border border-[#111111] text-[#111111] text-xs font-semibold rounded-xl hover:bg-[#F8F9FA] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print Invoice</span>
            </button>
            <a
              href={invoicePdfHref}
              download
              onClick={() => pushToast('Invoice PDF download শুরু হচ্ছে...', 'info')}
              className="py-2.5 px-4 border border-[#E5E7EB] bg-[#F8F9FA] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Invoice</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-4 bg-[#25D366] text-white text-xs font-semibold rounded-xl hover:bg-[#1EBE5D] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Confirm on WhatsApp</span>
            </a>
            <Link
              to={`/track-order?id=${encodeURIComponent(order.id)}`}
              className="py-2.5 px-4 bg-[#E05A2B] text-white text-xs font-semibold rounded-xl hover:bg-[#C84B20] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>Track Order</span>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
