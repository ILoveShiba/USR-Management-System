import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDisplayDate, getTodayIso } from '../../utils/formatters';

interface DatePickerModalProps {
  open: boolean;
  value: string; // YYYY-MM-DD
  onChange: (nextDate: string) => void;
  onClose: () => void;
  title?: string;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export const DatePickerModal: React.FC<DatePickerModalProps> = ({
  open,
  value,
  onChange,
  onClose,
  title = '選擇日期',
}) => {
  const todayIso = getTodayIso();

  const initialDate = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (open) {
      setViewYear(initialDate.year);
      setViewMonth(initialDate.month);
    }
  }, [open, initialDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push(`${viewYear}-${mm}-${dd}`);
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!open) return null;

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const yearOptions: number[] = [];
  for (let y = 2020; y <= 2035; y++) yearOptions.push(y);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-modal border border-linen-300 overflow-hidden">
        {/* 頂部標題 */}
        <div className="flex items-center justify-between px-6 py-4 bg-rosewood-50 border-b border-rosewood-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rosewood-500 text-white flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-800">{title}</h3>
              <p className="text-xs text-rosewood-700">
                {value ? `目前選取：${formatDisplayDate(value)}` : '請點選下方日曆日期'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉日期視窗"
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-white/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 年月導覽列 */}
        <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="上個月"
            className="p-2 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-700 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <select
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-linen-300 bg-linen-50 text-sm font-semibold text-stone-800 outline-none focus:border-rosewood-500"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
            <select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-linen-300 bg-linen-50 text-sm font-semibold text-stone-800 outline-none focus:border-rosewood-500"
            >
              {Array.from({ length: 12 }, (_, idx) => (
                <option key={idx} value={idx}>
                  {idx + 1} 月
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="下個月"
            className="p-2 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-700 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* 星期標題與日期格 */}
        <div className="px-6 pb-5">
          <div className="grid grid-cols-7 gap-1 text-center mb-2">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={day}
                className={`text-xs font-semibold py-1 ${
                  idx === 0
                    ? 'text-rosewood-600'
                    : idx === 6
                      ? 'text-sage-600'
                      : 'text-stone-500'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((iso, i) => {
              if (!iso) return <div key={`empty-${i}`} className="h-10" />;
              const dayNum = Number(iso.split('-')[2]);
              const isSelected = iso === value;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    onClose();
                  }}
                  className={`h-10 rounded-xl text-sm font-medium transition-all flex items-center justify-center ${
                    isSelected
                      ? 'bg-rosewood-500 text-white font-bold shadow-sm'
                      : isToday
                        ? 'bg-rosewood-50 text-rosewood-700 ring-2 ring-rosewood-300 font-semibold'
                        : 'text-stone-700 hover:bg-linen-200'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>
        </div>

        {/* 底部操作列 */}
        <div className="px-6 py-3.5 bg-linen-50 border-t border-linen-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onChange(todayIso);
              onClose();
            }}
            className="px-3.5 py-2 rounded-xl text-sm font-semibold text-rosewood-600 hover:bg-rosewood-50 transition-colors"
          >
            選取今天
          </button>
          <div className="flex items-center gap-2">
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-stone-500 hover:bg-linen-200 transition-colors"
              >
                清除
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-stone-800 text-white hover:bg-stone-700 transition-colors"
            >
              關閉
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DatePickerFieldProps {
  label: string;
  value: string;
  onChange: (nextDate: string) => void;
  required?: boolean;
  placeholder?: string;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label,
  value,
  onChange,
  required,
  placeholder = '點選開啟日曆視窗',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <label className="block text-sm font-semibold text-stone-700 mb-1.5">
        {label}
        {required && <span className="text-rosewood-500 ml-1">*</span>}
      </label>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-linen-300 bg-white hover:border-rosewood-400 focus:border-rosewood-500 focus:ring-2 focus:ring-rosewood-100 text-left transition-all"
      >
        <span className={value ? 'text-stone-800 font-medium' : 'text-stone-400'}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rosewood-50 text-rosewood-600 text-xs font-semibold shrink-0">
          <Calendar className="w-3.5 h-3.5" />
          選擇日期
        </span>
      </button>

      <DatePickerModal
        open={open}
        value={value}
        onChange={onChange}
        onClose={() => setOpen(false)}
        title={`選擇${label}`}
      />
    </div>
  );
};
