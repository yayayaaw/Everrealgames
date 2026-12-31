import React from 'react';

interface TacticalSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  description?: string;
}

export const TacticalSwitch: React.FC<TacticalSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onChange}
    className="w-full flex items-center justify-between gap-3 py-1.5 text-left group cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-xs font-medium text-slate-200 group-hover:text-white transition-colors">
        {label}
      </div>
      {description && (
        <div className="text-[11px] text-slate-500 leading-snug mt-0.5">{description}</div>
      )}
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 ${
        checked
          ? 'border-slate-200 bg-slate-100'
          : 'border-white/15 bg-[#090B0E] group-hover:border-white/30'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          checked ? 'translate-x-5 bg-[#07080A]' : 'translate-x-1 bg-slate-400'
        }`}
      />
    </span>
  </button>
);

interface TacticalSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}

export const TacticalSlider: React.FC<TacticalSliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono-num text-[11px] font-bold text-white">{displayValue}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="va-range"
        style={{
          background: `linear-gradient(to right, #e2e8f0 0%, #e2e8f0 ${pct}%, rgba(255,255,255,0.12) ${pct}%, rgba(255,255,255,0.12) 100%)`,
        }}
      />
    </div>
  );
};

interface CalibratedStatBarProps {
  label: string;
  value: number;
  max: number;
  display: string;
  accent?: string;
}

export const CalibratedStatBar: React.FC<CalibratedStatBarProps> = ({
  label,
  value,
  max,
  display,
  accent = 'from-slate-400 via-slate-200 to-white',
}) => {
  const pct = Math.max(4, Math.min(100, (value / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400 font-medium">{label}</span>
        <span className="font-mono-num text-slate-100 font-bold">{display}</span>
      </div>
      <div className="relative h-2 rounded-sm bg-black/55 border border-white/8 overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${accent} transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]`}
          style={{ width: `${pct}%` }}
        />
        {/* Subtle 25% / 50% / 75% calibration notches */}
        <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-black/45" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-black/45" />
        <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-black/45" />
      </div>
    </div>
  );
};
