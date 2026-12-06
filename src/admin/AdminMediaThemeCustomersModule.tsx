import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BrandLogo, BrandMark } from '../components/BrandLogo';
import { SafeImage } from '../components/SafeImage';
import { useCms } from '../store/cmsStore';
import { formatBDT } from '../utils/commerce';
import { compressImageUpload } from '../utils/imageOptimizer';
import { BulkDeleteBar, toggleId } from './BulkDeleteBar';

export function AdminMediaModule() {
  const { state, updateState, addMediaItem, deleteMediaItem, bulkDeleteMediaItems, pushToast } = useCms();
  const [selectedMediaIds, setSelectedMediaIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const result = await compressImageUpload(file, 1600, 0.84);
    if (!result.ok || !result.dataUrl) {
      pushToast(result.error || 'Upload rejected', 'error');
      return;
    }
    const savedKb = Math.max(1, Math.round((result.sizeBytes || 0) / 1024));
    const origKb = Math.max(1, Math.round((result.originalBytes || file.size) / 1024));
    addMediaItem({
      id: `m-${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, '.webp'),
      url: result.dataUrl,
      mimeType: result.mimeType || 'image/webp',
      sizeBytes: result.sizeBytes || file.size,
      category: 'Uploaded WebP',
      createdAt: new Date().toISOString(),
    });
    pushToast(`Optimized WebP (${origKb} KB → ${savedKb} KB)`, 'success');
  };

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    if (urlInput.toLowerCase().includes('.svg')) {
      pushToast('SVG image URLs are blocked for Stored XSS prevention.', 'error');
      return;
    }
    addMediaItem({
      id: `m-${Date.now()}`,
      name: nameInput.trim() || 'External Image',
      url: urlInput.trim(),
      mimeType: 'image/jpeg',
      sizeBytes: 0,
      category: 'External',
      createdAt: new Date().toISOString(),
    });
    setUrlInput('');
    setNameInput('');
  };

  const filtered = state.mediaLibrary.filter((m) =>
    `${m.name} ${m.category}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#111111]">Media Library</h1>
          <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
            Strict MIME allowlist: WebP, PNG, JPEG, AVIF (max 5MB). SVG uploads are blocked for security.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer self-start sm:self-auto">
          <Upload className="w-4 h-4" />
          <span>Upload Image</span>
          <input
            type="file"
            accept="image/webp,image/png,image/jpeg,image/avif"
            onChange={handleUploadFile}
            className="hidden"
          />
        </label>
      </div>

      {/* Search & External URL */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 flex items-center bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-[#555B66] mr-2 shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search media by title or category..."
            className="w-full text-xs bg-transparent outline-none"
          />
        </div>
        <form onSubmit={handleAddUrl} className="lg:col-span-7 flex flex-wrap gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Image title"
            className="w-36 px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl"
          />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Add HTTPS image URL..."
            className="flex-1 min-w-[160px] px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            Add URL
          </button>
        </form>
      </div>

      <BulkDeleteBar
        total={filtered.length}
        selectedCount={filtered.filter((x) => selectedMediaIds.has(x.id)).length}
        label={`${filtered.length}টি media`}
        onToggleAll={(checked) => setSelectedMediaIds(checked ? new Set(filtered.map((x) => x.id)) : new Set())}
        onDelete={() => {
          const ids = filtered.filter((x) => selectedMediaIds.has(x.id)).map((x) => x.id);
          if (ids.length && window.confirm(`${ids.length}টি media item delete করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) {
            bulkDeleteMediaItems(ids); setSelectedMediaIds(new Set());
          }
        }}
      />

      {/* Gallery Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/3] bg-[#F8F9FA] relative">
              <SafeImage src={item.url} alt={item.name} className="w-full h-full object-cover" />
              <input type="checkbox" aria-label={`Select ${item.name}`}
                checked={selectedMediaIds.has(item.id)}
                onChange={(e) => setSelectedMediaIds((prev) => toggleId(prev, item.id, e.target.checked))}
                className="absolute top-2 left-2 w-4 h-4 accent-[#111111] cursor-pointer bg-white rounded" />
            </div>
            <div className="p-3 space-y-2">
              {editingId === item.id ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Media title"
                    className="w-full px-2 py-1 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                  />
                  <input
                    type="url"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="HTTPS image URL"
                    className="w-full px-2 py-1 text-[11px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg font-mono-tabular"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel media edit"
                      className="p-1 text-[#555B66] hover:bg-[#F8F9FA] rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!editName.trim() || !editUrl.trim()) return;
                        if (editUrl.toLowerCase().includes('.svg')) {
                          pushToast('SVG image URLs are blocked for security.', 'error');
                          return;
                        }
                        updateState((prev) => ({
                          ...prev,
                          mediaLibrary: prev.mediaLibrary.map((m) =>
                            m.id === item.id
                              ? { ...m, name: editName.trim(), url: editUrl.trim() }
                              : m
                          ),
                        }));
                        setEditingId(null);
                        pushToast('Media item updated', 'success');
                      }}
                      aria-label="Save media edit"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-[#111111] text-white rounded-lg cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-xs font-semibold text-[#111111] truncate">{item.name}</p>
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(item.url);
                        pushToast('Copied image URL', 'info');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-[#F8F9FA] rounded-lg hover:bg-[#111111] hover:text-white cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy URL</span>
                    </button>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditName(item.name);
                          setEditUrl(item.url);
                        }}
                        aria-label={`Edit ${item.name}`}
                        className="p-1 text-[#111111] hover:bg-[#F8F9FA] rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMediaItem(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="p-1 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminThemeModule() {
  const { state, updateState, pushToast } = useCms();
  const { theme } = state.settings;

  const updateTheme = (patch: Partial<typeof theme>) => {
    updateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: { ...prev.settings.theme, ...patch },
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Theme &amp; Brand Colors</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Customize CHAIR ANGAN palette, logo/favicon identity, font pairing, and global badge copy live.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
          <h2 className="text-sm font-semibold">Color System</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {(
              [
                ['bgColor', 'Crisp White BG'],
                ['surfaceColor', 'Ultra-Light Surface'],
                ['inkColor', 'Jet Black Ink'],
                ['stoneColor', 'Slate Muted Text'],
                ['borderColor', 'Subtle Border'],
                ['accentColor', 'Terracotta Orange'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#555B66]">{label}</span>
                <div className="flex items-center gap-2 border border-[#E5E7EB] rounded-xl p-2 bg-[#F8F9FA]/50">
                  <input
                    type="color"
                    value={theme[key]}
                    onChange={(e) => updateTheme({ [key]: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <span className="text-xs font-mono-tabular">{theme[key]}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E5E7EB]">
            <div>
              <label className="block text-xs font-semibold mb-1">Free Delivery Badge Text</label>
              <input
                type="text"
                value={theme.freeDeliveryBadgeText}
                onChange={(e) => updateTheme({ freeDeliveryBadgeText: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">COD Trust Badge Text</label>
              <input
                type="text"
                value={theme.codBadgeText}
                onChange={(e) => updateTheme({ codBadgeText: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              updateTheme({
                bgColor: '#FFFFFF',
                surfaceColor: '#F8F9FA',
                inkColor: '#111111',
                stoneColor: '#555B66',
                borderColor: '#E5E7EB',
                accentColor: '#E05A2B',
              });
              pushToast('Restored default CHAIR ANGAN palette', 'info');
            }}
            className="text-xs underline text-[#555B66] hover:text-[#111111] cursor-pointer"
          >
            Reset to Default Brand Palette
          </button>
        </div>

        {/* Live Brand & Favicon Preview */}
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
          <h2 className="text-sm font-semibold">Brand Mark &amp; Browser Favicon Preview</h2>
          <div className="p-5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-center">
            <BrandLogo brandName={state.settings.brandName} />
          </div>
          <div className="p-4 rounded-xl bg-[#111111] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-md bg-[#F8F9FA] text-[#111111] flex items-center justify-center">
                <BrandMark className="w-5 h-5" />
              </span>
              <div className="text-xs">
                <p className="font-medium">CHAIR ANGAN — Modern Seating</p>
                <p className="text-[10px] text-white/60">chairangan.com/favicon.svg active</p>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Font Pairing</label>
            <select
              value={theme.fontPairing}
              onChange={(e) =>
                updateTheme({
                  fontPairing: e.target.value as typeof theme.fontPairing,
                })
              }
              className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl bg-[#F8F9FA]/60"
            >
              <option value="Jakarta + Hind Siliguri">Plus Jakarta Sans + Hind Siliguri</option>
              <option value="Editorial Serif + Hind Siliguri">Editorial Serif + Hind Siliguri</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminCustomersModule() {
  const { state, blockPhoneNumber, unblockPhoneNumber, bulkUnblockPhones, markMessageRead, deleteContactMessage, bulkDeleteContactMessages } =
    useCms();
  const [selectedMsgIds, setSelectedMsgIds] = useState<Set<string>>(new Set());
  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(new Set());
  const [newBlockPhone, setNewBlockPhone] = useState('');
  const [newBlockReason, setNewBlockReason] = useState('');

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        email?: string;
        phone: string;
        district: string;
        orderCount: number;
        totalSpent: number;
        badCount: number;
      }
    >();
    for (const o of state.orders) {
      const existing = map.get(o.phone) || {
        name: o.customerName,
        email: o.customerEmail,
        phone: o.phone,
        district: o.district,
        orderCount: 0,
        totalSpent: 0,
        badCount: 0,
      };
      if (!existing.email && o.customerEmail) existing.email = o.customerEmail;
      existing.orderCount += 1;
      if (o.status !== 'Cancelled' && o.status !== 'Returned') {
        existing.totalSpent += o.totalBdt;
      } else {
        existing.badCount += 1;
      }
      map.set(o.phone, existing);
    }
    return Array.from(map.values());
  }, [state.orders]);

  const handleAddBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockPhone.trim()) return;
    blockPhoneNumber(newBlockPhone.trim(), newBlockReason.trim() || 'Manual Admin Block');
    setNewBlockPhone('');
    setNewBlockReason('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Customers, Inbox &amp; Blocklist</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Monitor buyer order history, respond to Contact Us inquiries, and manage blocked phone numbers.
        </p>
      </div>

      {/* Contact Us Inbox */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#E05A2B]" />
          <h2 className="text-sm font-semibold">Contact Us Inbox ({state.contactMessages.length})</h2>
        </div>
        <BulkDeleteBar
          total={state.contactMessages.length}
          selectedCount={state.contactMessages.filter((m) => selectedMsgIds.has(m.id)).length}
          label={`${state.contactMessages.length}টি message`}
          onToggleAll={(checked) => setSelectedMsgIds(checked ? new Set(state.contactMessages.map((m) => m.id)) : new Set())}
          onDelete={() => {
            const ids = state.contactMessages.filter((m) => selectedMsgIds.has(m.id)).map((m) => m.id);
            if (ids.length && window.confirm(`${ids.length}টি message delete করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) {
              bulkDeleteContactMessages(ids); setSelectedMsgIds(new Set());
            }
          }}
        />
        <div className="space-y-3">
          {state.contactMessages.map((msg) => (
            <div
              key={msg.id}
              className={`p-4 rounded-xl border ${
                msg.isRead ? 'bg-[#F8F9FA]/40 border-[#E5E7EB]' : 'bg-white border-[#E05A2B]/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input type="checkbox" aria-label={`Select message from ${msg.name}`}
                    checked={selectedMsgIds.has(msg.id)}
                    onChange={(e) => setSelectedMsgIds((prev) => toggleId(prev, msg.id, e.target.checked))}
                    className="w-4 h-4 accent-[#111111] cursor-pointer" />
                  <span className="font-semibold text-[#111111]">{msg.name}</span>
                  <span className="font-mono-tabular text-[#555B66]">{msg.phone}</span>
                  {msg.email && <span className="text-[#555B66]">· {msg.email}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={`https://wa.me/88${msg.phone.replace(/\D/g, '').replace(/^88/, '')}?text=${encodeURIComponent(
                      `আসসালামু আলাইকুম ${msg.name}, CHAIR ANGAN থেকে আপনার মেসেজের প্রেক্ষিতে যোগাযোগ করছি।`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold rounded-lg"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={`tel:${msg.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E5E7EB] text-[#111111] text-[11px] font-semibold rounded-lg hover:border-[#111111]"
                  >
                    <Phone className="w-3 h-3" />
                    <span>Call</span>
                  </a>
                  {msg.email && (
                    <a
                      href={`mailto:${msg.email}?subject=${encodeURIComponent(
                        `Re: Your inquiry at ${state.settings.brandName}`
                      )}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E5E7EB] text-[#111111] text-[11px] font-semibold rounded-lg hover:border-[#111111]"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Email</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => blockPhoneNumber(msg.phone, 'Blocked from Contact Inbox')}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-red-200 text-red-700 text-[11px] font-semibold rounded-lg hover:bg-red-50 cursor-pointer"
                  >
                    <Ban className="w-3 h-3" />
                    <span>Block</span>
                  </button>
                  {!msg.isRead && (
                    <button
                      type="button"
                      onClick={() => markMessageRead(msg.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111111] text-white text-[11px] rounded-lg cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Mark Read</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteContactMessage(msg.id)}
                    aria-label="Delete message"
                    className="p-1 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#111111]/85">{msg.message}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Directory & Blocklist Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4 overflow-x-auto">
          <h2 className="text-sm font-semibold">Customer Directory</h2>
          <table className="w-full text-xs min-w-[440px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-left text-[#555B66]">
                <th className="pb-2">Customer</th>
                <th className="pb-2">Phone</th>
                <th className="pb-2 text-right">Orders</th>
                <th className="pb-2 text-right">Returns</th>
                <th className="pb-2 text-right">Lifetime Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]/60">
              {customers.map((c) => (
                <tr key={c.phone}>
                  <td className="py-2.5 font-medium text-[#111111]">
                    {c.name}
                    {c.email && (
                      <span className="block text-[11px] text-emerald-700 font-normal">
                        {c.email}
                      </span>
                    )}
                    <span className="block text-[11px] text-[#555B66]">{c.district}</span>
                  </td>
                  <td className="py-2.5 font-mono-tabular">{c.phone}</td>
                  <td className="py-2.5 text-right tabular-nums">{c.orderCount}</td>
                  <td className="py-2.5 text-right tabular-nums text-red-700">{c.badCount}</td>
                  <td className="py-2.5 text-right tabular-nums font-semibold">
                    {formatBDT(c.totalSpent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Blocked Phone Numbers Manager */}
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Ban className="w-4 h-4 text-red-600" />
            <h2 className="text-sm font-semibold">Blocked Phone Numbers</h2>
          </div>

          <form onSubmit={handleAddBlock} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="tel"
                required
                value={newBlockPhone}
                onChange={(e) => setNewBlockPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="flex-1 px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg font-mono-tabular"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Block</span>
              </button>
            </div>
            <input
              type="text"
              value={newBlockReason}
              onChange={(e) => setNewBlockReason(e.target.value)}
              placeholder="Reason (e.g. Repeat fake COD spam)"
              className="w-full px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
            />
          </form>

          <BulkDeleteBar
            total={state.blockedPhones.length}
            selectedCount={state.blockedPhones.filter((b) => selectedBlockIds.has(b.id)).length}
            label={`${state.blockedPhones.length}টি নম্বর`}
            deleteLabel="Bulk Unblock"
            onToggleAll={(checked) => setSelectedBlockIds(checked ? new Set(state.blockedPhones.map((b) => b.id)) : new Set())}
            onDelete={() => {
              const ids = state.blockedPhones.filter((b) => selectedBlockIds.has(b.id)).map((b) => b.id);
              if (ids.length && window.confirm(`${ids.length}টি নম্বর unblock করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) {
                bulkUnblockPhones(ids); setSelectedBlockIds(new Set());
              }
            }}
          />
          <div className="space-y-2">
            {state.blockedPhones.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-red-50/70 border border-red-200/70 text-xs"
              >
                <div className="flex items-start gap-2">
                  <input type="checkbox" aria-label={`Select ${b.phone}`}
                    checked={selectedBlockIds.has(b.id)}
                    onChange={(e) => setSelectedBlockIds((prev) => toggleId(prev, b.id, e.target.checked))}
                    className="w-4 h-4 mt-0.5 accent-[#111111] cursor-pointer" />
                  <div>
                  <p className="font-mono-tabular font-semibold text-red-900">{b.phone}</p>
                  <p className="text-[11px] text-red-700">{b.reason}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => unblockPhoneNumber(b.id)}
                  className="px-2.5 py-1 bg-white border border-red-200 text-red-700 text-[11px] font-semibold rounded-lg hover:bg-red-600 hover:text-white cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
