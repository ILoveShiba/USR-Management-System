import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumberStepperProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  accent?: 'rosewood' | 'sage' | 'honey' | 'plum';
}

export const NumberStepper: React.FC<NumberStepperProps> = ({
  label,
  value,
  onChange,
  min = 0,
  accent = 'rosewood',
}) => {
  const accentRing = {
    rosewood: 'focus-within:border-rosewood-500',
    sage: 'focus-within:border-sage-500',
    honey: 'focus-within:border-honey-500',
    plum: 'focus-within:border-plum-500',
  }[accent];

  return (
    <div
      className={`flex items-center justify-between gap-2 bg-white border border-linen-300 rounded-2xl px-3.5 py-2.5 transition-colors ${accentRing}`}
    >
      <span className="text-sm font-medium text-stone-700 leading-tight">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, (value || 0) - 1))}
          aria-label={`減少${label}`}
          className="w-8 h-8 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-600 flex items-center justify-center transition-colors active:scale-95"
        >
          <Minus className="w-4 h-4" />
        </button>
        <input
          type="number"
          min={min}
          value={value ?? 0}
          onChange={(e) => {
            const parsed = parseInt(e.target.value, 10);
            onChange(Number.isNaN(parsed) ? 0 : Math.max(min, parsed));
          }}
          className="w-12 text-center text-base font-semibold text-stone-800 bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => onChange((value || 0) + 1)}
          aria-label={`增加${label}`}
          className="w-8 h-8 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-600 flex items-center justify-center transition-colors active:scale-95"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
