import React, { useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useCms } from '../store/cmsStore';
import { compressImageUpload } from '../utils/imageOptimizer';

export function ImagePickerField({
  label,
  value,
  onChange,
  allowEmpty = false,
}: {
  label: string;
  value: string | undefined;
  onChange: (nextUrl: string) => void;
  allowEmpty?: boolean;
}) {
  const { state, addMediaItem, pushToast } = useCms();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCompressing(true);
    try {
      const result = await compressImageUpload(file, 1600, 0.84);
      if (!result.ok || !result.dataUrl) {
        pushToast(result.error || 'Image rejected', 'error');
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
        category: 'Optimized WebP',
        createdAt: new Date().toISOString(),
      });
      onChange(result.dataUrl);
      pushToast(`Optimized to crisp WebP (${origKb} KB → ${savedKb} KB)`, 'success');
    } finally {
      setCompressing(false);
    }
  };

  const handleUrlInput = (raw: string) => {
    if (raw.toLowerCase().includes('.svg')) {
      pushToast('SVG image URLs are blocked for security (XSS prevention).', 'error');
      return;
    }
    onChange(raw);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-[#555B66]">{label}</label>
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#E05A2B] cursor-pointer">
            {compressing ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Upload className="w-3 h-3" />
            )}
            <span>{compressing ? 'Optimizing...' : 'Upload & Optimize'}</span>
            <input
              type="file"
              disabled={compressing}
              accept="image/webp,image/png,image/jpeg,image/avif"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => setLibraryOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-[#111111] text-[11px] font-semibold hover:border-[#111111] cursor-pointer"
          >
            <ImageIcon className="w-3 h-3" />
            <span>Media Library</span>
          </button>
          {allowEmpty && value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-red-200 text-red-600 text-[11px] hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {value ? (
          <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#F8F9FA] border border-[#E5E7EB] shrink-0">
            <SafeImage src={value} alt={label} className="w-full h-full object-cover" />
          </div>
        ) : null}
        <input
          type="text"
          value={value || ''}
          onChange={(e) => handleUrlInput(e.target.value)}
          placeholder="Paste HTTPS image URL or click Upload / Media Library..."
          className="flex-1 px-3 py-1.5 text-xs bg-[#F8F9FA]/70 border border-[#E5E7EB] rounded-lg font-mono-tabular"
        />
      </div>

      {libraryOpen && (
        <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#111111]">
              Select from Media Library ({state.mediaLibrary.length})
            </span>
            <button
              type="button"
              onClick={() => setLibraryOpen(false)}
              className="p-1 text-[#555B66] hover:text-[#111111] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-44 overflow-y-auto">
            {state.mediaLibrary.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onChange(m.url);
                  setLibraryOpen(false);
                }}
                className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E5E7EB] hover:border-[#E05A2B] bg-white cursor-pointer"
                title={m.name}
              >
                <SafeImage src={m.url} alt={m.name} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
