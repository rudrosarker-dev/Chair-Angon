import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Copy,
  Download,
  MessageCircle,
  Phone,
  Printer,
  Send,
  ShieldAlert,
  Pencil,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useCms } from '../store/cmsStore';
import type { CourierPartner, Order, OrderStatus } from '../types/cms';
import { computeCourierFraudRatio } from '../utils/antifraud';
import { formatBDT, generateOrdersCsv } from '../utils/commerce';
import { printOrderInvoice } from '../utils/invoice';
import { isSupabaseConfigured, supabaseBookCourier } from '../utils/supabaseAdapter';
import { BulkDeleteBar, toggleId } from './BulkDeleteBar';

const STATUS_TABS: Array<'All' | OrderStatus | 'Flagged'> = [
  'All',
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
  'Flagged',
];

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];

export function AdminOrdersModule() {
  const {
    state,
    adminToken,
    backendStatus,
    updateOrderStatus,
    editOrder,
    deleteOrder,
    bulkDeleteOrders,
    assignCourier,
    blockPhoneNumber,
    pushToast,
  } = useCms();

  const [tab, setTab] = useState<(typeof STATUS_TABS)[number]>('All');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [editDraft, setEditDraft] = useState<Order | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [fraudCheckOrderId, setFraudCheckOrderId] = useState<string | null>(null);
  const [bookingOrderId, setBookingOrderId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [courierDraft, setCourierDraft] = useState<
    Record<string, { partner: CourierPartner; trackingId: string }>
  >({});

  const hasEdgeProxy =
    (backendStatus.backendActive && backendStatus.dbConfigured && Boolean(adminToken)) ||
    (isSupabaseConfigured() && Boolean(adminToken));

  const filteredOrders = useMemo(() => {
    if (tab === 'All') return state.orders;
    if (tab === 'Flagged') {
      return state.orders.filter(
        (o) => o.riskLevel === 'High Risk' || o.riskLevel === 'Medium'
      );
    }
    return state.orders.filter((o) => o.status === tab);
  }, [state.orders, tab]);

  const handleExportCsv = () => {
    const csv = generateOrdersCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chair-angan-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${filteredOrders.length} orders to CSV`, 'success');
  };

  const handleApiCourierBook = async (order: Order, partner: CourierPartner) => {
    if (partner === 'Own Delivery') {
      assignCourier(order.id, partner, `OWN-${order.id.slice(-4)}`);
      return;
    }
    if (!hasEdgeProxy) {
      pushToast(
        `Hostinger .env-এ ${partner} API Key যুক্ত করলে এখান থেকেই সরাসরি ১-ক্লিকে বুকিং হবে।`,
        'info'
      );
      return;
    }
    setBookingOrderId(order.id);
    try {
      if (backendStatus.backendActive && backendStatus.dbConfigured) {
        const resp = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/book-courier`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ partner }),
        });
        const data = (await resp.json()) as { ok?: boolean; trackingId?: string; error?: string };
        if (resp.ok && data.ok && data.trackingId) {
          assignCourier(order.id, partner, data.trackingId);
        } else {
          pushToast(data.error || 'Courier API booking failed.', 'error');
        }
        return;
      }
      const res = await supabaseBookCourier(order.id, partner, adminToken);
      if (res.ok && res.trackingId) {
        assignCourier(order.id, partner, res.trackingId);
      } else {
        pushToast(res.error || 'Courier booking failed.', 'error');
      }
    } finally {
      setBookingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#111111]">
            Orders &amp; Courier (Fake-Order Radar)
          </h1>
          <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
            Verify COD orders, inspect risk signals, block fake numbers, print invoices, and book couriers.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E5E7EB] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111] cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Bulk CSV Export</span>
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-[#E5E7EB]">
        {STATUS_TABS.map((item) => {
          const count =
            item === 'All'
              ? state.orders.length
              : item === 'Flagged'
                ? state.orders.filter((o) => o.riskLevel !== 'Low').length
                : state.orders.filter((o) => o.status === item).length;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === item
                  ? 'bg-[#111111] text-white'
                  : 'text-[#555B66] hover:text-[#111111] hover:bg-[#F8F9FA]'
              }`}
            >
              {item === 'Flagged' ? 'Flagged / Suspicious' : item} ({count})
            </button>
          );
        })}
      </div>

      <BulkDeleteBar
        total={filteredOrders.length}
        selectedCount={filteredOrders.filter((o) => selectedIds.has(o.id)).length}
        label={`${filteredOrders.length}টি order`}
        onToggleAll={(checked) => setSelectedIds(checked ? new Set(filteredOrders.map((o) => o.id)) : new Set())}
        onDelete={() => {
          const ids = filteredOrders.filter((o) => selectedIds.has(o.id)).map((o) => o.id);
          if (ids.length && window.confirm(`${ids.length}টি order permanently delete করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) {
            void bulkDeleteOrders(ids); setSelectedIds(new Set());
          }
        }}
      />

      {/* Orders List */}
      <div className="space-y-4">
        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-sm text-[#555B66]">
            No orders in this status bucket.
          </div>
        ) : (
          filteredOrders.map((order) => {
            const isBlocked = state.blockedPhones.some((b) => b.phone === order.phone);
            const draft = courierDraft[order.id] || {
              partner: order.courierPartner || 'Steadfast',
              trackingId: order.courierTrackingId || '',
            };
            const waConfirmUrl = `https://wa.me/88${order.phone.replace(/^88/, '')}?text=${encodeURIComponent(
              `আসসালামু আলাইকুম ${order.customerName}, CHAIR ANGAN থেকে আপনার অর্ডার ${order.id} (মোট ${formatBDT(order.totalBdt)}, ফ্রি ডেলিভারি) কনফার্মেশনের জন্য যোগাযোগ করছি।`
            )}`;

            return (
              <div
                key={order.id}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4"
              >
                {/* Top Row: ID, Risk Badge, Status Selector */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input type="checkbox" aria-label={`Select order ${order.id}`}
                        checked={selectedIds.has(order.id)}
                        onChange={(e) => setSelectedIds((prev) => toggleId(prev, order.id, e.target.checked))}
                        className="w-4 h-4 accent-[#111111] cursor-pointer" />
                      <span className="font-mono-tabular text-sm font-bold text-[#111111]">
                        {order.id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                          order.riskLevel === 'High Risk'
                            ? 'bg-red-100 text-red-800'
                            : order.riskLevel === 'Medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {order.riskLevel === 'High Risk' && <AlertTriangle className="w-3 h-3" />}
                        {order.riskLevel}
                      </span>
                      <span className="text-xs text-[#555B66]">
                        {new Date(order.createdAt).toLocaleString('en-GB')}
                      </span>
                    </div>

                    {order.riskReasons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {order.riskReasons.map((reason, idx) => (
                          <span
                            key={`${order.id}-risk-${idx}`}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                              order.riskLevel === 'High Risk'
                                ? 'bg-red-50 text-red-800 border-red-200'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>{reason}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Order status for ${order.id}`}
                      value={order.status}
                      onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg outline-none"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E5E7EB] rounded-lg hover:bg-[#F8F9FA] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Invoice</span>
                    </button>
                    <button type="button" onClick={() => setEditDraft({ ...order, items: order.items.map((i) => ({ ...i })) })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E5E7EB] rounded-lg hover:bg-[#F8F9FA] cursor-pointer">
                      <Pencil className="w-3.5 h-3.5" /><span>Edit</span>
                    </button>
                    <button type="button"
                      onClick={() => { if (window.confirm(`Order ${order.id} delete করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) void deleteOrder(order.id); }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" /><span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* Customer & Items Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs sm:text-sm">
                  <div className="lg:col-span-5 space-y-1">
                    <p className="font-semibold text-[#111111]">{order.customerName}</p>
                    <p className="font-mono-tabular text-[#555B66]">{order.phone}</p>
                    <p className="text-[#555B66]">
                      {[order.address, order.upazila, order.district, order.division !== order.district ? order.division : '']
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    {order.note && (
                      <p className="text-xs text-[#E05A2B]">Note: {order.note}</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <a
                        href={`tel:+88${order.phone}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8F9FA] text-[#111111] text-xs font-medium hover:bg-[#111111] hover:text-white transition-colors"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Call</span>
                      </a>
                      <a
                        href={waConfirmUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#25D366]/15 text-emerald-800 text-xs font-medium hover:bg-[#25D366] hover:text-white transition-colors"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp Confirm</span>
                      </a>
                      <button
                        type="button"
                        disabled={isBlocked}
                        onClick={() =>
                          blockPhoneNumber(
                            order.phone,
                            order.riskReasons[0] || `Blocked from Order ${order.id}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-medium hover:bg-red-600 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        <span>{isBlocked ? 'Phone Blocked' : 'Block Phone'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFraudCheckOrderId((prev) => (prev === order.id ? null : order.id))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-medium hover:bg-amber-100 transition-colors cursor-pointer"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>Check Courier Fraud Ratio</span>
                      </button>
                    </div>

                    {fraudCheckOrderId === order.id && (() => {
                      const report = computeCourierFraudRatio(
                        order.phone,
                        state.orders,
                        order.deviceToken
                      );
                      return (
                        <div className="mt-2.5 p-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111111]">
                              Fraud Ratio Check · {report.normalizedPhone}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                report.verdict === 'High Fraud Risk'
                                  ? 'bg-red-100 text-red-800'
                                  : report.verdict === 'Safe to Ship'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {report.verdict}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-[11px]">
                            <div className="bg-white rounded-lg p-2 border border-[#E5E7EB]">
                              <p className="text-[#555B66]">Delivered</p>
                              <p className="font-bold text-emerald-700 tabular-nums">
                                {report.deliveredCount}
                              </p>
                            </div>
                            <div className="bg-white rounded-lg p-2 border border-[#E5E7EB]">
                              <p className="text-[#555B66]">Return/Cancel</p>
                              <p className="font-bold text-red-700 tabular-nums">
                                {report.cancelledOrReturnedCount}
                              </p>
                            </div>
                            <div className="bg-white rounded-lg p-2 border border-[#E5E7EB]">
                              <p className="text-[#555B66]">Success Rate</p>
                              <p className="font-bold text-[#111111] tabular-nums">
                                {report.successRatioPct !== null
                                  ? `${report.successRatioPct}%`
                                  : 'New Buyer'}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#555B66]">
                            <span>
                              Orders on phone: <b className="text-[#111111]">{report.totalOrders}</b>
                              {report.sameDeviceOrdersCount > 1 && (
                                <>
                                  {' · '}Same device:{' '}
                                  <b className="text-red-700">{report.sameDeviceOrdersCount}</b>
                                </>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(report.normalizedPhone);
                                pushToast(
                                  `Copied ${report.normalizedPhone} for Steadfast/Pathao/RedX fraud lookup`,
                                  'info'
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-[#E5E7EB] rounded-lg text-[#111111] font-medium hover:border-[#E05A2B] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy for Courier Portal</span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Items */}
                  <div className="lg:col-span-4 space-y-1.5">
                    {order.items.map((item, idx) => (
                      <div key={`${item.sku}-${idx}`} className="flex justify-between gap-2 text-xs">
                        <span className="text-[#111111]">
                          {item.name} × {item.quantity}
                        </span>
                        <span className="font-mono-tabular text-[#555B66]">
                          {formatBDT(item.lineTotalBdt)}
                        </span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-[#E5E7EB] flex justify-between font-bold text-sm text-[#111111]">
                      <span>COD Total</span>
                      <span className="tabular-nums">{formatBDT(order.totalBdt)}</span>
                    </div>
                  </div>

                  {/* Dual Courier Workflow */}
                  <div className="lg:col-span-3 bg-[#F8F9FA] rounded-xl p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                      <Truck className="w-3.5 h-3.5 text-[#E05A2B]" />
                      <span>Courier Booking</span>
                    </div>

                    <button
                      type="button"
                      disabled={bookingOrderId === order.id}
                      onClick={() => void handleApiCourierBook(order, draft.partner)}
                      className="w-full py-1.5 px-3 bg-[#111111] text-white text-xs font-semibold rounded-lg hover:bg-[#E05A2B] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      <span>
                        {bookingOrderId === order.id
                          ? 'Booking...'
                          : `1-Click Book (${draft.partner})`}
                      </span>
                    </button>

                    <select
                      aria-label={`Courier partner for ${order.id}`}
                      value={draft.partner}
                      onChange={(e) =>
                        setCourierDraft((prev) => ({
                          ...prev,
                          [order.id]: { ...draft, partner: e.target.value as CourierPartner },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                    >
                      <option value="Steadfast">Steadfast</option>
                      <option value="Pathao">Pathao</option>
                      <option value="RedX">RedX</option>
                      <option value="Own Delivery">Own Delivery</option>
                    </select>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={draft.trackingId}
                        onChange={(e) =>
                          setCourierDraft((prev) => ({
                            ...prev,
                            [order.id]: { ...draft, trackingId: e.target.value },
                          }))
                        }
                        placeholder="Tracking ID"
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          assignCourier(
                            order.id,
                            draft.partner,
                            draft.trackingId || `TRK-${order.id.slice(-4)}`
                          )
                        }
                        className="px-2.5 py-1.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#E05A2B] cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Printable Invoice Modal */}
      {editDraft && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Edit Order {editDraft.id}</h2>
              <button type="button" onClick={() => setEditDraft(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {([['customerName','Customer name'],['phone','Phone'],['division','Division'],['district','District'],['upazila','Area / Upazila'],['address','Address'],['note','Note']] as const).map(([key,label]) => (
              <label key={key} className="block text-xs font-semibold">{label}
                <input value={String(editDraft[key] || '')} onChange={(e) => setEditDraft({ ...editDraft, [key]: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-lg outline-none" />
              </label>
            ))}
            <label className="block text-xs font-semibold">Status
              <select value={editDraft.status} onChange={(e) => setEditDraft({ ...editDraft, status: e.target.value as OrderStatus })}
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-lg outline-none">
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Items (quantity — total server থেকে catalog দামে হিসাব হবে)</p>
              {editDraft.items.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex-1">{it.name}{it.variantName ? ` · ${it.variantName}` : ''}</span>
                  <input type="number" min={1} max={20} value={it.quantity} aria-label={`Quantity ${it.name}`}
                    onChange={(e) => setEditDraft({ ...editDraft, items: editDraft.items.map((x,i) => i===idx ? { ...x, quantity: Math.max(1, Math.min(20, Number(e.target.value)||1)) } : x) })}
                    className="w-20 px-2 py-1.5 border border-[#E5E7EB] rounded-lg outline-none" />
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" disabled={savingEdit} onClick={async () => {
                  setSavingEdit(true);
                  const ok = await editOrder(editDraft.id, {
                    customerName: editDraft.customerName, phone: editDraft.phone, division: editDraft.division,
                    district: editDraft.district, upazila: editDraft.upazila, address: editDraft.address,
                    note: editDraft.note || '', status: editDraft.status,
                    items: editDraft.items.map((i) => ({ productId: i.productId, variantName: i.variantName, quantity: i.quantity })),
                  });
                  setSavingEdit(false); if (ok) setEditDraft(null);
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#111111] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
                {savingEdit ? 'Saving…' : 'Save changes'}
              </button>
              <button type="button" onClick={() => setEditDraft(null)}
                className="px-4 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-medium cursor-pointer">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {invoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close invoice preview"
            onClick={() => setInvoiceOrder(null)}
            className="fixed inset-0 bg-black/50 no-print"
          />
          <div className="relative z-10 bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-[#E5E7EB] pb-4">
              <div>
                <p className="font-bold text-lg tracking-widest">{state.settings.brandName}</p>
                <p className="text-xs text-[#555B66]">{state.settings.address}</p>
                <p className="text-xs text-[#555B66] font-mono-tabular">{state.settings.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                aria-label="Close invoice"
                className="p-1 text-[#555B66] hover:text-[#111111] no-print"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-between text-xs">
              <div>
                <p className="font-semibold text-[#111111]">Bill &amp; Ship To:</p>
                <p>{invoiceOrder.customerName}</p>
                <p className="font-mono-tabular">{invoiceOrder.phone}</p>
                <p className="text-[#555B66]">
                  {invoiceOrder.address}, {invoiceOrder.upazila}, {invoiceOrder.district}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-tabular font-bold">Invoice #{invoiceOrder.id}</p>
                <p className="text-[#555B66]">
                  {new Date(invoiceOrder.createdAt).toLocaleDateString('en-GB')}
                </p>
                <p className="font-semibold text-emerald-700 mt-1">Cash on Delivery</p>
              </div>
            </div>

            <table className="w-full text-xs border-y border-[#E5E7EB]">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-left text-[#555B66]">
                  <th className="py-2">Product</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]/60">
                {invoiceOrder.items.map((i, idx) => (
                  <tr key={`${i.sku}-${idx}`}>
                    <td className="py-2">
                      {i.name} {i.variantName ? `(${i.variantName})` : ''}
                    </td>
                    <td className="py-2 text-right tabular-nums">{i.quantity}</td>
                    <td className="py-2 text-right tabular-nums">{formatBDT(i.lineTotalBdt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBDT(invoiceOrder.subtotalBdt)}</span>
              </div>
              {invoiceOrder.discountBdt > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({invoiceOrder.couponCode})</span>
                  <span className="tabular-nums">-{formatBDT(invoiceOrder.discountBdt)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery Charge</span>
                <span>৳0 (Free)</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-[#E5E7EB]">
                <span>Total Payable (COD)</span>
                <span className="tabular-nums">{formatBDT(invoiceOrder.totalBdt)}</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 no-print">
              <a
                href={`/api/orders/${encodeURIComponent(invoiceOrder.id)}/invoice.pdf`}
                download
                onClick={() => pushToast('Invoice PDF download শুরু হচ্ছে...', 'info')}
                className="px-4 py-2 border border-[#E5E7EB] bg-[#F8F9FA] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Invoice</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  printOrderInvoice(invoiceOrder, state.settings);
                  pushToast('Opening print-ready invoice...', 'info');
                }}
                className="px-4 py-2 bg-[#E05A2B] text-white text-xs font-semibold rounded-xl hover:bg-[#C84B20] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
