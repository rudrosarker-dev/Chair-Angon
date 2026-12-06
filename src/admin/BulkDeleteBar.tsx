import { Trash2 } from 'lucide-react';

/** Select-all + bulk-delete bar shown above admin lists. Existing admin style. */
export function BulkDeleteBar({
  total,
  selectedCount,
  label,
  onToggleAll,
  onDelete,
  deleteLabel = 'Bulk Delete',
}: {
  total: number;
  selectedCount: number;
  label: string;
  onToggleAll: (checked: boolean) => void;
  onDelete: () => void;
  deleteLabel?: string;
}) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111] cursor-pointer">
        <input
          type="checkbox"
          checked={selectedCount === total}
          ref={(el) => {
            if (el) el.indeterminate = selectedCount > 0 && selectedCount < total;
          }}
          onChange={(e) => onToggleAll(e.target.checked)}
          className="w-4 h-4 accent-[#111111] cursor-pointer"
        />
        <span>
          সব সিলেক্ট করুন ({label}){selectedCount > 0 ? ` — ${selectedCount}টি সিলেক্ট করা` : ''}
        </span>
      </label>
      <button
        type="button"
        disabled={selectedCount === 0}
        onClick={onDelete}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>
          {deleteLabel}
          {selectedCount > 0 ? ` (${selectedCount})` : ''}
        </span>
      </button>
    </div>
  );
}

export function toggleId(set: Set<string>, id: string, checked: boolean): Set<string> {
  const next = new Set(set);
  if (checked) next.add(id);
  else next.delete(id);
  return next;
}
