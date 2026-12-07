import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Columns3, LayoutGrid, List, RotateCcw } from 'lucide-react';

export type ViewMode = 'list' | 'card';

export interface ColumnDef {
  key: string;
  label: string;
  defaultVisible?: boolean;
  required?: boolean;
}

const PREF_STORAGE_PREFIX = 'meet_manager_view_pref_v1_';

interface StoredViewPref {
  viewMode: ViewMode;
  visibleCols: string[];
}

export function useViewPreferences(storageKey: string, columns: ColumnDef[]) {
  const defaultCols = columns
    .filter((c) => c.defaultVisible !== false || c.required)
    .map((c) => c.key);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const raw = localStorage.getItem(PREF_STORAGE_PREFIX + storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredViewPref>;
        if (parsed.viewMode === 'list' || parsed.viewMode === 'card') {
          return parsed.viewMode;
        }
      }
    } catch {
      // ignore
    }
    return 'list';
  });

  const [visibleCols, setVisibleCols] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PREF_STORAGE_PREFIX + storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredViewPref>;
        if (Array.isArray(parsed.visibleCols) && parsed.visibleCols.length > 0) {
          const validKeys = new Set(columns.map((c) => c.key));
          const filtered = parsed.visibleCols.filter((k) => validKeys.has(k));
          const requiredKeys = columns.filter((c) => c.required).map((c) => c.key);
          const merged = Array.from(new Set([...requiredKeys, ...filtered]));
          if (merged.length > 0) return merged;
        }
      }
    } catch {
      // ignore
    }
    return defaultCols;
  });

  useEffect(() => {
    try {
      const payload: StoredViewPref = { viewMode, visibleCols };
      localStorage.setItem(PREF_STORAGE_PREFIX + storageKey, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [storageKey, viewMode, visibleCols]);

  const toggleColumn = useCallback(
    (key: string) => {
      const col = columns.find((c) => c.key === key);
      if (col?.required) return;
      setVisibleCols((prev) => {
        if (prev.includes(key)) {
          if (prev.length <= 1) return prev;
          return prev.filter((k) => k !== key);
        }
        return [...prev, key];
      });
    },
    [columns]
  );

  const selectAllColumns = useCallback(() => {
    setVisibleCols(columns.map((c) => c.key));
  }, [columns]);

  const resetDefaultColumns = useCallback(() => {
    setVisibleCols(defaultCols);
  }, [defaultCols]);

  const isColVisible = useCallback(
    (key: string) => visibleCols.includes(key),
    [visibleCols]
  );

  return {
    viewMode,
    setViewMode,
    visibleCols,
    toggleColumn,
    selectAllColumns,
    resetDefaultColumns,
    isColVisible,
  };
}

interface ViewControlsProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  columns: ColumnDef[];
  visibleCols: string[];
  onToggleCol: (key: string) => void;
  onSelectAllCols: () => void;
  onResetCols: () => void;
}

export const ViewControls: React.FC<ViewControlsProps> = ({
  viewMode,
  onViewModeChange,
  columns,
  visibleCols,
  onToggleCol,
  onSelectAllCols,
  onResetCols,
}) => {
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!colMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [colMenuOpen]);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* 清單 / 卡片切換 */}
      <div className="inline-flex p-1 rounded-2xl bg-linen-200/80 border border-linen-300">
        <button
          type="button"
          onClick={() => onViewModeChange('list')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            viewMode === 'list'
              ? 'bg-white text-rosewood-700 shadow-sm'
              : 'text-stone-600 hover:text-stone-800'
          }`}
        >
          <List className="w-3.5 h-3.5" />
          清單
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('card')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            viewMode === 'card'
              ? 'bg-white text-rosewood-700 shadow-sm'
              : 'text-stone-600 hover:text-stone-800'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          卡片
        </button>
      </div>

      {/* 自定義欄位選單 */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setColMenuOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-semibold transition-colors ${
            colMenuOpen
              ? 'bg-rosewood-50 border-rosewood-300 text-rosewood-700'
              : 'bg-white border-linen-300 text-stone-700 hover:bg-linen-100'
          }`}
        >
          <Columns3 className="w-3.5 h-3.5" />
          顯示欄位（{visibleCols.length}/{columns.length}）
        </button>

        {colMenuOpen && (
          <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-modal border border-linen-300 z-40 overflow-hidden">
            <div className="px-4 py-3 bg-linen-50 border-b border-linen-200 flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700">自定義顯示欄位</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSelectAllCols}
                  className="text-[11px] font-semibold text-rosewood-600 hover:underline"
                >
                  全選
                </button>
                <button
                  type="button"
                  onClick={onResetCols}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-stone-500 hover:text-stone-800"
                  title="恢復預設欄位"
                >
                  <RotateCcw className="w-3 h-3" />
                  預設
                </button>
              </div>
            </div>

            <div className="p-2 max-h-72 overflow-y-auto space-y-1">
              {columns.map((col) => {
                const checked = visibleCols.includes(col.key);
                return (
                  <button
                    key={col.key}
                    type="button"
                    disabled={col.required}
                    onClick={() => onToggleCol(col.key)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-medium transition-colors ${
                      col.required
                        ? 'opacity-60 cursor-not-allowed text-stone-500'
                        : checked
                          ? 'bg-rosewood-50/70 text-stone-800 hover:bg-rosewood-50'
                          : 'text-stone-600 hover:bg-linen-100'
                    }`}
                  >
                    <span>
                      {col.label}
                      {col.required && (
                        <span className="ml-1.5 text-[10px] text-stone-400">必選</span>
                      )}
                    </span>
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        checked
                          ? 'bg-rosewood-500 border-rosewood-500 text-white'
                          : 'border-stone-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
