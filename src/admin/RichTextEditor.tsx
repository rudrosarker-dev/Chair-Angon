import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Link as LinkIcon,
  Type,
  Underline,
} from 'lucide-react';
import { sanitizeRichHtml, sanitizeUrl } from '../utils/security';

interface RichTextEditorProps {
  label?: string;
  value: string;
  onChange: (nextHtml: string) => void;
  rows?: number;
}

/**
 * Editorial Rich Text Toolbar (Bold, Italic, Underline, Font Size, Alignment, Text Color, Link URL)
 * Strictly sanitized through sanitizeRichHtml() on every change.
 */
export function RichTextEditor({ label, value, onChange, rows = 4 }: RichTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');

  const wrapSelection = (before: string, after: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || 'text';
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(sanitizeRichHtml(next));
  };

  const applyAlignment = (align: 'left' | 'center' | 'right') => {
    wrapSelection(`<p style="text-align: ${align}">`, '</p>');
  };

  const applyFontSize = (size: string) => {
    if (!size) return;
    wrapSelection(`<span style="font-size: ${size}">`, '</span>');
  };

  const applyColor = (hex: string) => {
    wrapSelection(`<span style="color: ${hex}">`, '</span>');
  };

  const insertLink = () => {
    const safeHref = sanitizeUrl(linkUrl);
    const labelText = linkText.trim() || safeHref;
    const snippet = `<a href="${safeHref}">${labelText}</a>`;
    onChange(sanitizeRichHtml(`${value} ${snippet}`));
    setLinkUrl('');
    setLinkText('');
    setLinkOpen(false);
  };

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-semibold text-[#111111]">{label}</label>}
      <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 bg-[#F8F9FA] border-b border-[#E5E7EB]">
          <button
            type="button"
            title="Bold"
            aria-label="Bold"
            onClick={() => wrapSelection('<b>', '</b>')}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Italic"
            aria-label="Italic"
            onClick={() => wrapSelection('<i>', '</i>')}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Underline"
            aria-label="Underline"
            onClick={() => wrapSelection('<u>', '</u>')}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-[#E5E7EB] mx-1" aria-hidden="true" />

          <div className="inline-flex items-center gap-1 px-1">
            <Type className="w-3.5 h-3.5 text-[#555B66]" />
            <select
              aria-label="Font size"
              defaultValue=""
              onChange={(e) => {
                applyFontSize(e.target.value);
                e.target.value = '';
              }}
              className="text-xs bg-white border border-[#E5E7EB] rounded px-1.5 py-0.5 outline-none"
            >
              <option value="">Size</option>
              <option value="13px">Small (13px)</option>
              <option value="16px">Normal (16px)</option>
              <option value="20px">Large (20px)</option>
              <option value="26px">Display (26px)</option>
            </select>
          </div>

          <span className="w-px h-4 bg-[#E5E7EB] mx-1" aria-hidden="true" />

          <button
            type="button"
            title="Align Left"
            aria-label="Align Left"
            onClick={() => applyAlignment('left')}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Align Center"
            aria-label="Align Center"
            onClick={() => applyAlignment('center')}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Align Right"
            aria-label="Align Right"
            onClick={() => applyAlignment('right')}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-[#E5E7EB] mx-1" aria-hidden="true" />

          {/* Text Color Swatches */}
          {['#111111', '#E05A2B', '#555B66', '#FFFFFF'].map((hex) => (
            <button
              key={hex}
              type="button"
              title={`Color ${hex}`}
              aria-label={`Apply color ${hex}`}
              onClick={() => applyColor(hex)}
              className="w-4 h-4 rounded-full border border-black/20 cursor-pointer"
              style={{ backgroundColor: hex }}
            />
          ))}

          <span className="w-px h-4 bg-[#E5E7EB] mx-1" aria-hidden="true" />

          <button
            type="button"
            title="Insert Link"
            aria-label="Insert Link"
            onClick={() => setLinkOpen((v) => !v)}
            className="p-1.5 rounded hover:bg-white text-[#111111] cursor-pointer"
          >
            <LinkIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {linkOpen && (
          <div className="p-2.5 bg-[#F8F9FA]/70 border-b border-[#E5E7EB] flex flex-wrap gap-2">
            <input
              type="text"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="Link label"
              className="flex-1 min-w-[120px] px-2.5 py-1 text-xs bg-white border border-[#E5E7EB] rounded-lg"
            />
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="/shop or https://..."
              className="flex-1 min-w-[150px] px-2.5 py-1 text-xs bg-white border border-[#E5E7EB] rounded-lg"
            />
            <button
              type="button"
              onClick={insertLink}
              className="px-3 py-1 bg-[#111111] text-white text-xs font-medium rounded-lg"
            >
              Insert
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={rows}
          value={value}
          onChange={(e) => onChange(sanitizeRichHtml(e.target.value))}
          className="w-full p-3 text-xs sm:text-sm outline-none bg-white font-sans leading-relaxed"
        />

        {/* Sanitized Live Preview */}
        <div className="px-3 py-2 bg-[#F8F9FA]/40 border-t border-[#E5E7EB] text-xs text-[#555B66]">
          <span className="font-semibold text-[#111111] mr-2">Live Preview:</span>
          <span
            className="cms-richtext inline"
            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }}
          />
        </div>
      </div>
    </div>
  );
}
