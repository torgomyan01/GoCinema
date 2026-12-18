'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export type CleanSelectOption = {
  value: string;
  label: string;
};

interface CleanSelectProps {
  value: string;
  options: CleanSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** light = ադմին, dark = հաճախորդի էջ */
  tone?: 'light' | 'dark';
  className?: string;
}

export default function CleanSelect({
  value,
  options,
  onChange,
  placeholder = 'Ընտրել…',
  disabled = false,
  tone = 'light',
  className = '',
}: CleanSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isDark = tone === 'dark';

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          isDark
            ? `border-white/12 bg-white/[0.06] text-white hover:border-emerald-400/40 hover:bg-white/[0.09] focus-visible:ring-2 focus-visible:ring-emerald-400/40 ${
                open ? 'border-emerald-400/50 ring-2 ring-emerald-400/30' : ''
              }`
            : `border-gray-200 bg-white text-gray-900 hover:border-emerald-400 hover:bg-emerald-50/40 focus-visible:ring-2 focus-visible:ring-emerald-500/30 ${
                open ? 'border-emerald-500 ring-2 ring-emerald-500/20' : ''
              }`
        }`}
      >
        <span
          className={`truncate ${
            selected
              ? ''
              : isDark
                ? 'font-normal text-white/40'
                : 'font-normal text-gray-400'
          }`}
        >
          {selected?.label || placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          } ${isDark ? 'text-white/45' : 'text-gray-400'}`}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className={`absolute left-0 right-0 z-40 mt-1.5 max-h-56 overflow-y-auto rounded-xl border p-1 shadow-xl ${
            isDark
              ? 'border-white/12 bg-[#121a16] shadow-black/40'
              : 'border-gray-200 bg-white shadow-gray-200/80'
          }`}
        >
          <li role="option">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                !value
                  ? isDark
                    ? 'bg-emerald-500/15 text-emerald-200'
                    : 'bg-emerald-50 text-emerald-800'
                  : isDark
                    ? 'text-white/45 hover:bg-white/5 hover:text-white/80'
                    : 'text-gray-400 hover:bg-gray-50 hover:text-gray-700'
              }`}
            >
              {placeholder}
              {!value && <Check className="h-4 w-4 shrink-0" />}
            </button>
          </li>
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? isDark
                        ? 'bg-emerald-500/20 text-emerald-100'
                        : 'bg-emerald-50 text-emerald-900'
                      : isDark
                        ? 'text-white/85 hover:bg-white/5'
                        : 'text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {active && <Check className="h-4 w-4 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
