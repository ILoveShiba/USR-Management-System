import React, { useEffect, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { formatDisplayTime } from '../../utils/formatters';

interface TimePickerModalProps {
  open: boolean;
  value: string; // HH:mm
  onChange: (nextTime: string) => void;
  onClose: () => void;
  title?: string;
}

const QUICK_TIMES = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '16:00',
];

const HOURS_MORNING = [8, 9, 10, 11];
const HOURS_AFTERNOON = [12, 13, 14, 15, 16, 17];
const HOURS_EVENING = [18, 19, 20, 21];
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const TimePickerModal: React.FC<TimePickerModalProps> = ({
  open,
  value,
  onChange,
  onClose,
  title = '選擇會議時間',
}) => {
  const parseInitial = () => {
    if (value && /^\d{2}:\d{2}$/.test(value)) {
      const [h, m] = value.split(':');
      return { hour: Number(h), minute: m };
    }
    return { hour: 14, minute: '00' };
  };

  const [hour, setHour] = useState<number>(() => parseInitial().hour);
  const [minute, setMinute] = useState<string>(() => parseInitial().minute);

  useEffect(() => {
    if (open) {
      const init = parseInitial();
      setHour(init.hour);
      setMinute(init.minute);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const formattedCurrent = `${String(hour).padStart(2, '0')}:${minute}`;

  const confirm = (timeVal: string) => {
    onChange(timeVal);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/45 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-modal border border-linen-300 overflow-hidden">
        {/* 頂部標題 */}
        <div className="flex items-center justify-between px-6 py-4 bg-sage-50 border-b border-sage-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sage-500 text-white flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-800">{title}</h3>
              <p className="text-xs text-sage-700">
                目前選取：{formatDisplayTime(formattedCurrent)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉時間視窗"
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-white/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* 常用時段快速點選 */}
          <div>
            <p className="text-xs font-semibold text-stone-500 mb-2">常用會議時間（點一下即選取）</p>
            <div className="grid grid-cols-5 gap-2">
              {QUICK_TIMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => confirm(t)}
                  className={`py-2 rounded-xl text-sm font-semibold border transition-all ${
                    t === formattedCurrent
                      ? 'bg-sage-500 text-white border-sage-500 shadow-sm'
                      : 'bg-linen-50 text-stone-700 border-linen-300 hover:border-sage-400 hover:bg-sage-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* 選擇小時 */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-stone-500">自訂小時</p>
            <div className="space-y-2">
              {[
                { label: '上午', hours: HOURS_MORNING },
                { label: '下午', hours: HOURS_AFTERNOON },
                { label: '晚間', hours: HOURS_EVENING },
              ].map((group) => (
                <div key={group.label} className="flex items-center gap-2">
                  <span className="text-xs font-medium text-stone-500 w-9 shrink-0">
                    {group.label}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {group.hours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHour(h)}
                        className={`w-11 h-9 rounded-xl text-sm font-semibold transition-all ${
                          hour === h
                            ? 'bg-rosewood-500 text-white shadow-sm'
                            : 'bg-linen-100 text-stone-700 hover:bg-linen-200'
                        }`}
                      >
                        {String(h).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 選擇分鐘 */}
          <div>
            <p className="text-xs font-semibold text-stone-500 mb-2">自訂分鐘</p>
            <div className="grid grid-cols-6 gap-1.5">
              {MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinute(m)}
                  className={`h-9 rounded-xl text-sm font-semibold transition-all ${
                    minute === m
                      ? 'bg-rosewood-500 text-white shadow-sm'
                      : 'bg-linen-100 text-stone-700 hover:bg-linen-200'
                  }`}
                >
                  :{m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 底部確認列 */}
        <div className="px-6 py-4 bg-linen-50 border-t border-linen-200 flex items-center justify-between">
          <div className="text-sm font-bold text-stone-800">
            {formatDisplayTime(formattedCurrent)}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-stone-600 hover:bg-linen-200 transition-colors"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => confirm(formattedCurrent)}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-rosewood-500 text-white hover:bg-rosewood-600 transition-colors shadow-sm"
            >
              確定時間
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface TimePickerFieldProps {
  label: string;
  value: string;
  onChange: (nextTime: string) => void;
  required?: boolean;
  placeholder?: string;
}

export const TimePickerField: React.FC<TimePickerFieldProps> = ({
  label,
  value,
  onChange,
  required,
  placeholder = '點選開啟時間視窗',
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
        className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-linen-300 bg-white hover:border-sage-500 focus:border-sage-500 focus:ring-2 focus:ring-sage-100 text-left transition-all"
      >
        <span className={value ? 'text-stone-800 font-medium' : 'text-stone-400'}>
          {value ? formatDisplayTime(value) : placeholder}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sage-50 text-sage-700 text-xs font-semibold shrink-0">
          <Clock className="w-3.5 h-3.5" />
          選擇時間
        </span>
      </button>

      <TimePickerModal
        open={open}
        value={value}
        onChange={onChange}
        onClose={() => setOpen(false)}
        title={`選擇${label}`}
      />
    </div>
  );
};
