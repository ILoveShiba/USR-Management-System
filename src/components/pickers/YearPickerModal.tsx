import React, { useEffect, useState } from 'react';
import { Calendar, CalendarRange, X } from 'lucide-react';
import { formatRecordYear } from '../../utils/formatters';
import { DatePickerModal } from './DatePickerModal';

interface YearOrDateFieldProps {
  label: string;
  mode: 'academic' | 'calendar'; // academic: 學年度 (113 學年度), calendar: 西元年度 (2026)
  value: string;
  onChange: (nextVal: string) => void;
  required?: boolean;
}

const ACADEMIC_YEARS = [
  '106',
  '107',
  '108',
  '109',
  '110',
  '111',
  '112',
  '113',
  '114',
  '115',
  '116',
  '117',
];

const CALENDAR_YEARS = ['2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028'];

export const YearOrDateField: React.FC<YearOrDateFieldProps> = ({
  label,
  mode,
  value,
  onChange,
  required,
}) => {
  const [openYearModal, setOpenYearModal] = useState(false);
  const [openExactDateModal, setOpenExactDateModal] = useState(false);

  useEffect(() => {
    if (!openYearModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenYearModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openYearModal]);

  const options = mode === 'academic' ? ACADEMIC_YEARS : CALENDAR_YEARS;

  return (
    <div>
      <label className="block text-sm font-semibold text-stone-700 mb-1.5">
        {label}
        {required && <span className="text-rosewood-500 ml-1">*</span>}
      </label>
      <button
        type="button"
        onClick={() => setOpenYearModal(true)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-linen-300 bg-white hover:border-plum-500 focus:border-plum-500 text-left transition-all"
      >
        <span className={value ? 'text-stone-800 font-medium' : 'text-stone-400'}>
          {formatRecordYear(value, mode)}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-plum-50 text-plum-600 text-xs font-semibold shrink-0">
          <CalendarRange className="w-3.5 h-3.5" />
          開窗選取
        </span>
      </button>

      {openYearModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpenYearModal(false);
          }}
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-modal border border-linen-300 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-plum-50 border-b border-plum-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-plum-500 text-white flex items-center justify-center">
                  <CalendarRange className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-800">選擇{label}</h3>
                  <p className="text-xs text-plum-600">
                    可直接點選常用年度，或切換為精確日曆選擇
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenYearModal(false)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-white/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-2.5">
                {options.map((opt) => {
                  const selected = value === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        onChange(opt);
                        setOpenYearModal(false);
                      }}
                      className={`py-3 px-4 rounded-2xl text-sm font-semibold border transition-all ${
                        selected
                          ? 'bg-plum-500 text-white border-plum-500 shadow-sm'
                          : 'bg-linen-50 text-stone-700 border-linen-300 hover:border-plum-400 hover:bg-plum-50'
                      }`}
                    >
                      {mode === 'calendar' ? `${opt} 年` : `${opt} 學年度`}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-linen-200">
                <button
                  type="button"
                  onClick={() => {
                    setOpenYearModal(false);
                    setOpenExactDateModal(true);
                  }}
                  className="w-full py-3 px-4 rounded-2xl border border-dashed border-rosewood-300 bg-rosewood-50/50 hover:bg-rosewood-50 text-rosewood-700 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  改用月曆開窗指定精確年月日
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DatePickerModal
        open={openExactDateModal}
        value={value.includes('-') ? value : ''}
        onChange={(iso) => onChange(iso)}
        onClose={() => setOpenExactDateModal(false)}
        title={`指定${label}（精確日期）`}
      />
    </div>
  );
};
