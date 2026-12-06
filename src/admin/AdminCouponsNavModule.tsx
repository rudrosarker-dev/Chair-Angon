import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FileEdit,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCms } from '../store/cmsStore';
import type { Coupon, CustomPage, NavItem } from '../types/cms';
import { formatBDT } from '../utils/commerce';
import { BulkDeleteBar, toggleId } from './BulkDeleteBar';

export function AdminCouponsModule() {
  const { state, saveCoupon, deleteCoupon, bulkDeleteCoupons } = useCms();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percentage'>('fixed');
  const [discountValue, setDiscountValue] = useState(500);
  const [minOrderBdt, setMinOrderBdt] = useState(5000);
  const [maxUses, setMaxUses] = useState(100);
  const [expiresAt, setExpiresAt] = useState('2027-12-31');
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleaned) return;
    const next: Coupon = {
      id: `cpn-${Date.now()}`,
      code: cleaned,
      discountType,
      discountValue: Math.max(1, Number(discountValue)),
      minOrderBdt: Math.max(0, Number(minOrderBdt)),
      maxUses: Math.max(1, Number(maxUses)),
      usedCount: 0,
      expiresAt: `${expiresAt}T23:59:59Z`,
      isActive: true,
    };
    saveCoupon(next);
    setCode('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon) return;
    const cleaned = editingCoupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleaned) return;
    const datePart = editingCoupon.expiresAt.slice(0, 10) || '2027-12-31';
    saveCoupon({
      ...editingCoupon,
      code: cleaned,
      discountValue: Math.max(1, Number(editingCoupon.discountValue)),
      minOrderBdt: Math.max(0, Number(editingCoupon.minOrderBdt)),
      maxUses: Math.max(1, Number(editingCoupon.maxUses)),
      expiresAt: `${datePart}T23:59:59Z`,
    });
    setEditingCoupon(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Coupon &amp; Promo Codes</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Create, edit, pause, or delete percentage and fixed BDT promo codes enforced authoritatively at cart and checkout.
        </p>
      </div>

      {/* Create Coupon Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-[#111111]">+ Create Coupon</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label htmlFor="cpn-code" className="block text-[11px] font-semibold text-[#555B66] mb-1">
              Code (Uppercase)
            </label>
            <input
              id="cpn-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="EID1000"
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg font-mono-tabular uppercase"
            />
          </div>
          <div>
            <label htmlFor="cpn-type" className="block text-[11px] font-semibold text-[#555B66] mb-1">
              Discount Type
            </label>
            <select
              id="cpn-type"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percentage')}
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
            >
              <option value="fixed">Fixed BDT (৳)</option>
              <option value="percentage">Percentage (%)</option>
            </select>
          </div>
          <div>
            <label htmlFor="cpn-val" className="block text-[11px] font-semibold text-[#555B66] mb-1">
              Value
            </label>
            <input
              id="cpn-val"
              type="number"
              min={1}
              required
              value={discountValue}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cpn-min" className="block text-[11px] font-semibold text-[#555B66] mb-1">
              Min Order (৳)
            </label>
            <input
              id="cpn-min"
              type="number"
              min={0}
              value={minOrderBdt}
              onChange={(e) => setMinOrderBdt(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cpn-max" className="block text-[11px] font-semibold text-[#555B66] mb-1">
              Max Uses
            </label>
            <input
              id="cpn-max"
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cpn-exp" className="block text-[11px] font-semibold text-[#555B66] mb-1">
              Expiry Date
            </label>
            <input
              id="cpn-exp"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
            />
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Coupon</span>
        </button>
      </form>

      {/* Inline Edit Coupon Panel */}
      {editingCoupon && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-[#F8F9FA] border-2 border-[#111111] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">
              Editing Coupon: <span className="font-mono-tabular">{editingCoupon.code}</span>
            </h2>
            <button
              type="button"
              onClick={() => setEditingCoupon(null)}
              aria-label="Cancel coupon edit"
              className="p-1 text-[#555B66] hover:text-[#111111] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label htmlFor="edit-cpn-code" className="block text-[11px] font-semibold text-[#555B66] mb-1">
                Code
              </label>
              <input
                id="edit-cpn-code"
                type="text"
                required
                value={editingCoupon.code}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, code: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg font-mono-tabular uppercase"
              />
            </div>
            <div>
              <label htmlFor="edit-cpn-type" className="block text-[11px] font-semibold text-[#555B66] mb-1">
                Discount Type
              </label>
              <select
                id="edit-cpn-type"
                value={editingCoupon.discountType}
                onChange={(e) =>
                  setEditingCoupon({
                    ...editingCoupon,
                    discountType: e.target.value as 'fixed' | 'percentage',
                  })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg"
              >
                <option value="fixed">Fixed BDT (৳)</option>
                <option value="percentage">Percentage (%)</option>
              </select>
            </div>
            <div>
              <label htmlFor="edit-cpn-val" className="block text-[11px] font-semibold text-[#555B66] mb-1">
                Value
              </label>
              <input
                id="edit-cpn-val"
                type="number"
                min={1}
                required
                value={editingCoupon.discountValue}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, discountValue: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-cpn-min" className="block text-[11px] font-semibold text-[#555B66] mb-1">
                Min Order (৳)
              </label>
              <input
                id="edit-cpn-min"
                type="number"
                min={0}
                value={editingCoupon.minOrderBdt}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, minOrderBdt: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-cpn-max" className="block text-[11px] font-semibold text-[#555B66] mb-1">
                Max Uses
              </label>
              <input
                id="edit-cpn-max"
                type="number"
                min={1}
                value={editingCoupon.maxUses}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, maxUses: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-cpn-exp" className="block text-[11px] font-semibold text-[#555B66] mb-1">
                Expiry Date
              </label>
              <input
                id="edit-cpn-exp"
                type="date"
                value={editingCoupon.expiresAt.slice(0, 10)}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, expiresAt: `${e.target.value}T23:59:59Z` })
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={editingCoupon.isActive}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, isActive: e.target.checked })
                }
                className="rounded border-[#E5E7EB]"
              />
              <span>Coupon Active (uncheck to pause)</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingCoupon(null)}
                className="px-3.5 py-2 bg-white border border-[#E5E7EB] text-xs font-semibold rounded-xl hover:border-[#111111] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Coupon Changes</span>
              </button>
            </div>
          </div>
        </form>
      )}

      <BulkDeleteBar
        total={state.coupons.length}
        selectedCount={state.coupons.filter((c) => selectedIds.has(c.id)).length}
        label={`${state.coupons.length}টি coupon`}
        onToggleAll={(checked) => setSelectedIds(checked ? new Set(state.coupons.map((c) => c.id)) : new Set())}
        onDelete={() => {
          const ids = state.coupons.filter((c) => selectedIds.has(c.id)).map((c) => c.id);
          if (ids.length && window.confirm(`${ids.length}টি coupon delete করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) {
            bulkDeleteCoupons(ids); setSelectedIds(new Set());
          }
        }}
      />

      {/* Active Coupons Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-x-auto">
        <table className="w-full text-xs sm:text-sm min-w-[660px]">
          <thead>
            <tr className="border-b border-[#E5E7EB] text-left text-[#555B66] bg-[#F8F9FA]/50">
              <th className="p-3.5 font-semibold w-10"><span className="sr-only">Select</span></th>
              <th className="p-3.5 font-semibold">Code</th>
              <th className="p-3.5 font-semibold">Discount</th>
              <th className="p-3.5 font-semibold">Min Order</th>
              <th className="p-3.5 font-semibold">Usage</th>
              <th className="p-3.5 font-semibold">Expires</th>
              <th className="p-3.5 font-semibold">Status</th>
              <th className="p-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]/60">
            {state.coupons.map((c) => (
              <tr key={c.id} className="hover:bg-[#F8F9FA]/40">
                <td className="p-3.5"><input type="checkbox" aria-label={`Select coupon ${c.code}`}
                  checked={selectedIds.has(c.id)}
                  onChange={(e) => setSelectedIds((prev) => toggleId(prev, c.id, e.target.checked))}
                  className="w-4 h-4 accent-[#111111] cursor-pointer" /></td>
                <td className="p-3.5 font-mono-tabular font-bold text-[#111111]">{c.code}</td>
                <td className="p-3.5 tabular-nums">
                  {c.discountType === 'percentage' ? `${c.discountValue}%` : formatBDT(c.discountValue)}
                </td>
                <td className="p-3.5 tabular-nums text-[#555B66]">{formatBDT(c.minOrderBdt)}</td>
                <td className="p-3.5 font-mono-tabular text-[#555B66]">
                  {c.usedCount} / {c.maxUses}
                </td>
                <td className="p-3.5 text-[#555B66]">{c.expiresAt.slice(0, 10)}</td>
                <td className="p-3.5">
                  <button
                    type="button"
                    onClick={() => saveCoupon({ ...c, isActive: !c.isActive })}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {c.isActive ? 'Active' : 'Paused'}
                  </button>
                </td>
                <td className="p-3.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingCoupon({ ...c })}
                      aria-label={`Edit coupon ${c.code}`}
                      className="p-1.5 text-[#111111] hover:bg-[#F8F9FA] rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingCoupon?.id === c.id) setEditingCoupon(null);
                        deleteCoupon(c.id);
                      }}
                      aria-label={`Delete coupon ${c.code}`}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminNavigationModule() {
  const { state, updateState, saveCustomPage, setAdminJumpTarget, pushToast } = useCms();
  const [locationFilter, setLocationFilter] = useState<
    'header' | 'footer_company' | 'footer_support'
  >('header');
  const [newLabel, setNewLabel] = useState('');
  const [newHref, setNewHref] = useState('/shop');

  const items = state.navigation
    .filter((n) => n.location === locationFilter)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const destinationPresets = [
    { group: 'Storefront Pages', label: 'Home (/)', href: '/' },
    { group: 'Storefront Pages', label: 'Shop All (/shop)', href: '/shop' },
    { group: 'Storefront Pages', label: 'Track Order (/track-order)', href: '/track-order' },
    { group: 'Storefront Pages', label: 'My Account (/account)', href: '/account' },
    { group: 'Policy & Info Pages', label: 'About Us (/about)', href: '/about' },
    { group: 'Policy & Info Pages', label: 'Contact Us (/contact)', href: '/contact' },
    {
      group: 'Policy & Info Pages',
      label: 'Delivery & Return (/delivery-return-policy)',
      href: '/delivery-return-policy',
    },
    { group: 'Policy & Info Pages', label: 'Privacy Policy (/privacy-policy)', href: '/privacy-policy' },
    { group: 'Policy & Info Pages', label: 'Terms & Conditions (/terms)', href: '/terms' },
    ...state.categories.map((c) => ({
      group: 'Categories',
      label: `Category: ${c.name} (/category/${c.slug})`,
      href: `/category/${c.slug}`,
    })),
    ...state.customPages.map((p) => ({
      group: 'Custom Pages',
      label: `Custom Page: ${p.title} (/p/${p.slug})`,
      href: `/p/${p.slug}`,
    })),
  ];

  const handleJumpToDestinationEditor = (href: string, label: string) => {
    const clean = (href || '').trim();
    if (clean === '/' || clean === '') {
      setAdminJumpTarget({ tab: 'content', builderNode: 'hero' });
      return;
    }
    if (
      clean === '/about' ||
      clean === '/contact' ||
      clean === '/privacy-policy' ||
      clean === '/terms' ||
      clean === '/delivery-return-policy'
    ) {
      setAdminJumpTarget({ tab: 'content', builderNode: 'builtin_pages' });
      return;
    }
    if (clean === '/shop' || clean.startsWith('/category/')) {
      setAdminJumpTarget({ tab: 'products' });
      return;
    }
    if (clean.startsWith('/p/')) {
      const slug = clean.replace('/p/', '').split('/')[0];
      const exists = state.customPages.some((p) => p.slug === slug);
      if (!exists && slug) {
        const autoPage: CustomPage = {
          id: `cp-${Date.now()}`,
          slug,
          title: label || slug,
          eyebrow: state.settings.brandName,
          subtitle: '',
          metaDescription: label || slug,
          bodyHtml: `<p>${label || slug} পেজের বিস্তারিত তথ্য এখানে লিখুন।</p>`,
          sections: [],
          showInAutoFooter: false,
          isPublished: true,
          updatedAt: new Date().toISOString(),
        };
        saveCustomPage(autoPage);
      }
      setAdminJumpTarget({ tab: 'content', builderNode: 'custom_pages', customPageSlug: slug });
      return;
    }
    setAdminJumpTarget({ tab: 'content', builderNode: 'custom_pages' });
  };

  const updateItem = (id: string, patch: Partial<NavItem>) => {
    updateState((prev) => ({
      ...prev,
      navigation: prev.navigation.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  };

  const moveItem = (id: string, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= items.length) return;
    const a = items[idx];
    const b = items[targetIdx];
    updateState((prev) => ({
      ...prev,
      navigation: prev.navigation.map((n) => {
        if (n.id === a.id) return { ...n, sortOrder: b.sortOrder };
        if (n.id === b.id) return { ...n, sortOrder: a.sortOrder };
        return n;
      }),
    }));
  };

  const handleAddMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const item: NavItem = {
      id: `nav-${Date.now()}`,
      location: locationFilter,
      label: newLabel.trim(),
      href: newHref.trim() || '/',
      sortOrder: items.length + 1,
      isVisible: true,
    };
    updateState((prev) => ({ ...prev, navigation: [...prev.navigation, item] }));
    setNewLabel('');
    setNewHref('/shop');
    pushToast(`Added "${item.label}" to menu`, 'success');
  };

  const handleCreateDedicatedPageAndLink = () => {
    const title = newLabel.trim();
    if (!title) {
      pushToast('প্রথমে মেনুর নাম (Menu Label) লিখুন।', 'error');
      return;
    }
    const baseSlug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `page-${Date.now().toString().slice(-4)}`;
    const route = `/p/${baseSlug}`;

    const existing = state.customPages.find((p) => p.slug === baseSlug);
    if (!existing) {
      const createdPage: CustomPage = {
        id: `cp-${Date.now()}`,
        slug: baseSlug,
        title,
        eyebrow: state.settings.brandName,
        subtitle: '',
        metaDescription: title,
        bodyHtml: `<p><b>${title}</b> পেজের লেখা ও ছবি এখানে যোগ করুন।</p>`,
        sections: [],
        showInAutoFooter: false,
        isPublished: true,
        updatedAt: new Date().toISOString(),
      };
      saveCustomPage(createdPage);
    }

    const item: NavItem = {
      id: `nav-${Date.now()}`,
      location: locationFilter,
      label: title,
      href: route,
      sortOrder: items.length + 1,
      isVisible: true,
    };
    updateState((prev) => ({ ...prev, navigation: [...prev.navigation, item] }));
    setNewLabel('');
    setNewHref('/shop');
    setAdminJumpTarget({ tab: 'content', builderNode: 'custom_pages', customPageSlug: baseSlug });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Navigation &amp; Menus</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Rename, style, select destination pages, create new custom pages in 1 click, or jump straight to editing any linked page&apos;s text &amp; images.
        </p>
      </div>

      {/* Menu Location Tabs */}
      <div className="inline-flex flex-wrap bg-white p-1 rounded-xl border border-[#E5E7EB] gap-1">
        {[
          { id: 'header', label: 'Header Navigation' },
          { id: 'footer_company', label: 'Footer: Company & Legal' },
          { id: 'footer_support', label: 'Footer: Support' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setLocationFilter(t.id as typeof locationFilter)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
              locationFilter === t.id ? 'bg-[#111111] text-white' : 'text-[#555B66]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Menu Items Editor */}
      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                  Menu Label
                </label>
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => updateItem(item.id, { label: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-lg"
                />
              </div>

              <div className="lg:col-span-4">
                <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                  Choose Destination Page
                </label>
                <select
                  value={
                    destinationPresets.some((d) => d.href === item.href) ? item.href : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      updateItem(item.id, { href: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-1.5 text-xs bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-lg"
                >
                  {destinationPresets.map((d) => (
                    <option key={d.href} value={d.href}>
                      {d.label}
                    </option>
                  ))}
                  <option value="__custom__">Custom URL / Route...</option>
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                  Exact Route / URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={item.href}
                    onChange={(e) => updateItem(item.id, { href: e.target.value })}
                    className="flex-1 px-3 py-1.5 text-sm bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-lg font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => handleJumpToDestinationEditor(item.href, item.label)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-[#E05A2B] text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors"
                    title="Edit text, images, and sections of this destination page"
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    <span>Edit Page</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Styling & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]/60">
              <span className="text-[11px] text-[#555B66]">
                Opens: <code className="font-mono-tabular text-[#111111]">{item.href}</code>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateItem(item.id, { style: { ...item.style, bold: !item.style?.bold } })
                  }
                  className={`px-2.5 py-1 text-xs rounded-lg border cursor-pointer ${
                    item.style?.bold
                      ? 'bg-[#111111] text-white border-[#111111] font-bold'
                      : 'bg-white border-[#E5E7EB]'
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateItem(item.id, { style: { ...item.style, italic: !item.style?.italic } })
                  }
                  className={`px-2.5 py-1 text-xs rounded-lg border italic cursor-pointer ${
                    item.style?.italic
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white border-[#E5E7EB]'
                  }`}
                >
                  I
                </button>
                <input
                  type="color"
                  aria-label={`Text color for ${item.label}`}
                  value={item.style?.color || '#111111'}
                  onChange={(e) =>
                    updateItem(item.id, { style: { ...item.style, color: e.target.value } })
                  }
                  className="w-7 h-7 rounded cursor-pointer border border-[#E5E7EB]"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(item.id, -1)}
                  aria-label="Move up"
                  className="p-1.5 border border-[#E5E7EB] rounded-lg disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveItem(item.id, 1)}
                  aria-label="Move down"
                  className="p-1.5 border border-[#E5E7EB] rounded-lg disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateItem(item.id, { isVisible: !item.isVisible })}
                  aria-label={item.isVisible ? 'Hide item' : 'Show item'}
                  className="p-1.5 border border-[#E5E7EB] rounded-lg cursor-pointer"
                >
                  {item.isVisible ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#555B66]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateState((prev) => ({
                      ...prev,
                      navigation: prev.navigation.filter((n) => n.id !== item.id),
                    }))
                  }
                  aria-label={`Delete ${item.label}`}
                  className="p-1.5 border border-[#E5E7EB] rounded-lg text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Menu Item + 1-Click Create New Destination Page */}
      <form
        onSubmit={handleAddMenuItem}
        className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#111111]">+ Add New Menu Link or Custom Page</h2>
          <p className="text-xs text-[#555B66] mt-0.5">
            আগের কোনো পেজ সিলেক্ট করুন, অথবা <b>&quot;Create New Page &amp; Edit Content&quot;</b> বাটনে ক্লিক করে নতুন পেজ খুলে সাথে সাথে লেখা ও ছবি সাজান।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Menu Label *</label>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Corporate Orders / Showroom"
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Pick Existing Page</label>
            <select
              value={destinationPresets.some((d) => d.href === newHref) ? newHref : '__custom__'}
              onChange={(e) => {
                if (e.target.value !== '__custom__') setNewHref(e.target.value);
              }}
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
            >
              {destinationPresets.map((d) => (
                <option key={d.href} value={d.href}>
                  {d.label}
                </option>
              ))}
              <option value="__custom__">Custom Route...</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Route / URL</label>
            <input
              type="text"
              value={newHref}
              onChange={(e) => setNewHref(e.target.value)}
              placeholder="/p/corporate-orders"
              className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg font-mono-tabular"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Link to Menu</span>
          </button>
          <button
            type="button"
            onClick={handleCreateDedicatedPageAndLink}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#E05A2B] hover:bg-[#C84B20] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create New Page &amp; Edit Content Now</span>
          </button>
        </div>
      </form>
    </div>
  );
}
