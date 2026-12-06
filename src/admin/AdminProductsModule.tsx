import React, { useState } from 'react';
import { Copy, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { IMG } from '../data/seedData';
import { useCms } from '../store/cmsStore';
import type { Category, Product } from '../types/cms';
import { formatBDT } from '../utils/commerce';
import { compressImageUpload } from '../utils/imageOptimizer';
import { RichTextEditor } from './RichTextEditor';
import { BulkDeleteBar, toggleId } from './BulkDeleteBar';

function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminProductsModule() {
  const {
    state,
    saveProduct,
    deleteProduct,
    bulkDeleteProducts,
    saveCategory,
    deleteCategory,
    pushToast,
  } = useCms();

  const [newCatName, setNewCatName] = useState('');
  const [newCatBangla, setNewCatBangla] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newImgUrl, setNewImgUrl] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const cat: Category = {
      id: `cat-${Date.now()}`,
      slug: slugify(newCatName),
      name: newCatName.trim(),
      banglaLabel: newCatBangla.trim() || newCatName.trim(),
      subtitle: `Explore handcrafted ${newCatName.trim()} from CHAIR ANGAN.`,
      heroImage: IMG.heroLiving,
      sortOrder: state.categories.length + 1,
      isVisible: true,
    };
    saveCategory(cat);
    setNewCatName('');
    setNewCatBangla('');
  };

  const openNewProduct = () => {
    setEditingProduct({
      id: `prod-${Date.now()}`,
      sku: `CA-NEW-${String(Date.now()).slice(-3)}`,
      slug: '',
      name: '',
      categorySlug: state.categories[0]?.slug || 'sofa',
      priceBdt: 12500,
      stockQty: 10,
      status: 'active',
      isBestSeller: false,
      isNewArrival: true,
      isTrending: false,
      images: [IMG.boss1a],
      variants: [{ id: `v-${Date.now()}`, name: 'Matte Black', swatchHex: '#111111', stockQty: 10 }],
      specs: {
        dimensions: '115 × 64 × 62 cm',
        material: 'Premium PU Leatherette & Steel',
        weightCapacity: '140 kg',
        baseType: 'Heavy-Duty 5-Star Base',
        assembly: 'Pre-Assembled Delivery',
      },
      descriptionHtml: '<p>Handcrafted seating by CHAIR ANGAN.</p>',
      warrantyText: '3 Years Frame & Hydraulic Warranty',
      rating: 4.9,
      reviewCount: 12,
    });
  };

  const handleDuplicate = (p: Product) => {
    saveProduct({
      ...p,
      id: `prod-${Date.now()}`,
      sku: `${p.sku}-COPY`,
      slug: `${p.slug}-${String(Date.now()).slice(-3)}`,
      name: `${p.name} (Copy)`,
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingProduct) return;
    const result = await compressImageUpload(file, 1400, 0.84);
    if (!result.ok || !result.dataUrl) {
      pushToast(result.error || 'Upload blocked', 'error');
      return;
    }
    const savedKb = Math.max(1, Math.round((result.sizeBytes || 0) / 1024));
    const origKb = Math.max(1, Math.round((result.originalBytes || file.size) / 1024));
    setEditingProduct({
      ...editingProduct,
      images: [...editingProduct.images, result.dataUrl],
    });
    pushToast(`Image optimized to WebP (${origKb} KB → ${savedKb} KB)`, 'success');
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name.trim()) return;
    saveProduct({
      ...editingProduct,
      slug: editingProduct.slug.trim() || slugify(editingProduct.name),
      priceBdt: Math.max(100, Math.round(editingProduct.priceBdt)),
    });
    setEditingProduct(null);
  };

  const visibleProducts = state.products.filter(
    (p) => filterCat === 'all' || p.categorySlug === filterCat
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#111111]">Products &amp; Categories</h1>
          <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
            Add or rename categories dynamically and manage your full furniture catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Product</span>
        </button>
      </div>

      {/* Store Categories Management Bar */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#111111]">Store Categories (100% Dynamic)</h2>
          <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category (e.g. Executive Chair)"
              className="px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg outline-none focus:border-[#111111]"
            />
            <input
              type="text"
              value={newCatBangla}
              onChange={(e) => setNewCatBangla(e.target.value)}
              placeholder="Bangla label (optional)"
              className="px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg outline-none focus:border-[#111111]"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg hover:bg-[#E05A2B] cursor-pointer"
            >
              + Add
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
              filterCat === 'all'
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-[#F8F9FA] text-[#111111] border-[#E5E7EB]'
            }`}
          >
            All ({state.products.length})
          </button>
          {state.categories.map((cat) => (
            <div
              key={cat.id}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs ${
                filterCat === cat.slug
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-[#F8F9FA] text-[#111111] border-[#E5E7EB]'
              }`}
            >
              {editingCatId === cat.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editingCatName.trim()) {
                      saveCategory({ ...cat, name: editingCatName.trim() });
                    }
                    setEditingCatId(null);
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={editingCatName}
                    onChange={(e) => setEditingCatName(e.target.value)}
                    className="w-28 px-1.5 py-0.5 text-xs bg-white text-[#111111] rounded"
                    autoFocus
                  />
                  <button type="submit" className="underline text-[11px]">
                    Save
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setFilterCat(cat.slug)}
                    className="font-medium cursor-pointer"
                  >
                    {cat.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${cat.name}`}
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setEditingCatName(cat.name);
                    }}
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${cat.name}`}
                    onClick={() => deleteCategory(cat.id)}
                    className="opacity-70 hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <BulkDeleteBar
        total={visibleProducts.length}
        selectedCount={visibleProducts.filter((x) => selectedIds.has(x.id)).length}
        label={`${visibleProducts.length}টি product`}
        onToggleAll={(checked) => setSelectedIds(checked ? new Set(visibleProducts.map((x) => x.id)) : new Set())}
        onDelete={() => {
          const ids = visibleProducts.filter((x) => selectedIds.has(x.id)).map((x) => x.id);
          if (ids.length && window.confirm(`${ids.length}টি product delete করবেন? ১০ সেকেন্ডের মধ্যে Undo করা যাবে।`)) {
            bulkDeleteProducts(ids); setSelectedIds(new Set());
          }
        }}
      />

      {/* Product Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleProducts.map((product) => (
          <div
            key={product.id}
            className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="flex gap-3 p-4">
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#F8F9FA] shrink-0">
                <SafeImage src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#555B66]">
                  <span className="inline-flex items-center gap-1.5">
                    <input type="checkbox" aria-label={`Select ${product.name}`}
                      checked={selectedIds.has(product.id)}
                      onChange={(e) => setSelectedIds((prev) => toggleId(prev, product.id, e.target.checked))}
                      className="w-4 h-4 accent-[#111111] cursor-pointer" />
                    <span className="font-mono-tabular">{product.sku}</span>
                  </span>
                  <span className={product.status === 'active' ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                    {product.status === 'active' ? 'Active' : 'Draft'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#111111] line-clamp-1 mt-0.5">
                  {product.name}
                </h3>
                <p className="text-sm font-bold text-[#111111] tabular-nums mt-1">
                  {formatBDT(product.priceBdt)}
                </p>
                <p className="text-[11px] text-[#555B66]">
                  Stock: {product.stockQty} · {product.categorySlug}
                </p>
              </div>
            </div>

            {/* Quick Toggles */}
            <div className="px-4 py-2.5 bg-[#F8F9FA]/70 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={product.status === 'active'}
                    onChange={(e) =>
                      saveProduct({ ...product, status: e.target.checked ? 'active' : 'draft' })
                    }
                    className="accent-[#111111]"
                  />
                  <span>Active</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={product.isBestSeller}
                    onChange={(e) => saveProduct({ ...product, isBestSeller: e.target.checked })}
                    className="accent-[#111111]"
                  />
                  <span>Best</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={product.isNewArrival}
                    onChange={(e) => saveProduct({ ...product, isNewArrival: e.target.checked })}
                    className="accent-[#111111]"
                  />
                  <span>New</span>
                </label>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingProduct(product)}
                  aria-label={`Edit ${product.name}`}
                  className="p-1.5 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#111111] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicate(product)}
                  aria-label={`Duplicate ${product.name}`}
                  className="p-1.5 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#111111] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteProduct(product.id)}
                  aria-label={`Delete ${product.name}`}
                  className="p-1.5 rounded-lg bg-white border border-[#E5E7EB] text-red-600 hover:border-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Product Editor Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close product editor"
            onClick={() => setEditingProduct(null)}
            className="fixed inset-0 bg-black/50"
          />
          <form
            onSubmit={handleSaveProduct}
            className="relative z-10 bg-white border border-[#E5E7EB] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h2 className="text-lg font-semibold text-[#111111]">
                {editingProduct.name ? `Edit: ${editingProduct.name}` : 'Create New Product'}
              </h2>
              <button type="button" onClick={() => setEditingProduct(null)} aria-label="Close modal">
                <X className="w-5 h-5 text-[#555B66]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">SKU *</label>
                <input
                  type="text"
                  required
                  value={editingProduct.sku}
                  onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editingProduct.categorySlug}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, categorySlug: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl bg-white"
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Price (BDT ৳) *</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={editingProduct.priceBdt}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, priceBdt: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.stockQty}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stockQty: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Dimensions</label>
                <input
                  type="text"
                  value={editingProduct.specs.dimensions}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      specs: { ...editingProduct.specs, dimensions: e.target.value },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Material</label>
                <input
                  type="text"
                  value={editingProduct.specs.material}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      specs: { ...editingProduct.specs, material: e.target.value },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Warranty</label>
                <input
                  type="text"
                  value={editingProduct.warrantyText}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, warrantyText: e.target.value })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                />
              </div>
            </div>

            {/* Multi-Image Manager (SVG Blocked) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold">
                Product Images (WebP/PNG/JPEG/AVIF only, SVG blocked)
              </label>
              <div className="flex flex-wrap gap-2">
                {editingProduct.images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#E5E7EB]">
                    <SafeImage src={url} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          images: editingProduct.images.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove image"
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={newImgUrl}
                  onChange={(e) => setNewImgUrl(e.target.value)}
                  placeholder="Paste HTTPS image URL..."
                  className="flex-1 min-w-[180px] px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newImgUrl.trim()) return;
                    setEditingProduct({
                      ...editingProduct,
                      images: [...editingProduct.images, newImgUrl.trim()],
                    });
                    setNewImgUrl('');
                  }}
                  className="px-3 py-1.5 bg-[#F8F9FA] border border-[#E5E7EB] text-xs font-semibold rounded-lg"
                >
                  Add URL
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] text-white text-xs font-medium rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/webp,image/png,image/jpeg,image/avif"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <RichTextEditor
              label="Rich Text Description"
              value={editingProduct.descriptionHtml}
              onChange={(html) => setEditingProduct({ ...editingProduct, descriptionHtml: html })}
              rows={3}
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 text-xs font-medium border border-[#E5E7EB] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#E05A2B] cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
