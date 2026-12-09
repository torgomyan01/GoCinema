'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateHy, formatDateKey } from '@/lib/format';

const MONTHS_HY = [
  'Հունվար',
  'Փետրվար',
  'Մարտ',
  'Ապրիլ',
  'Մայիս',
  'Հունիս',
  'Հուլիս',
  'Օգոստոս',
  'Սեպտեմբեր',
  'Հոկտեմբեր',
  'Նոյեմբեր',
  'Դեկտեմբեր',
];

const WEEKDAYS_SHORT_HY = ['Երկ', 'Երք', 'Չրք', 'Հնգ', 'Ուրբ', 'Շբթ', 'Կիր'];

function toKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function addDaysKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function parseKey(key: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

interface PackageDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
}

export default function PackageDatePicker({
  value,
  onChange,
}: PackageDatePickerProps) {
  const todayKey = useMemo(() => formatDateKey(new Date()), []);
  const initial = parseKey(value) ?? parseKey(todayKey)!;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync calendar view when value changes externally (e.g. opening edit modal)
  useEffect(() => {
    const parsed = parseKey(value);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [value]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDayUtc = new Date(Date.UTC(viewYear, viewMonth, 1));
    // Monday-first: 0 = Mon ... 6 = Sun
    const startOffset = (firstDayUtc.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(
      Date.UTC(viewYear, viewMonth + 1, 0)
    ).getUTCDate();

    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ key: toKey(viewYear, viewMonth, d), day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (key: string) => {
    onChange(key);
    setOpen(false);
  };

  const tomorrowKey = useMemo(() => addDaysKey(todayKey, 1), [todayKey]);
  const nextWeekendKey = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    const daysToSat = wd === 6 ? 0 : wd === 0 ? 6 : 6 - wd;
    return addDaysKey(todayKey, daysToSat);
  }, [todayKey]);

  const displayLabel = value
    ? formatDateHy(`${value}T12:00:00+04:00`, { weekday: true, year: true })
    : 'Ընտրել ամսաթիվ';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
          open
            ? 'border-fuchsia-500 bg-fuchsia-50/30 ring-2 ring-fuchsia-500/20'
            : 'border-gray-200 bg-white hover:border-fuchsia-300'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Calendar className="h-4 w-4 shrink-0 text-fuchsia-600" />
          <span
            className={`truncate ${
              value ? 'font-medium text-gray-900' : 'text-gray-400'
            }`}
          >
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
            open ? 'rotate-180 text-fuchsia-600' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xl sm:right-auto sm:w-80">
          {/* Quick shortcuts */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[
              { label: 'Այսօր', key: todayKey },
              { label: 'Վաղը', key: tomorrowKey },
              { label: 'Շաբաթ օր', key: nextWeekendKey },
            ].map((item) => {
              const active = value === item.key;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => selectDate(item.key)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-fuchsia-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-fuchsia-50 hover:text-fuchsia-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Month header */}
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Նախորդ ամիս"
              className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-gray-900">
              {MONTHS_HY[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Հաջորդ ամիս"
              className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS_SHORT_HY.map((w) => (
              <span
                key={w}
                className="py-1 text-[11px] font-semibold text-gray-400"
              >
                {w}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <span key={`empty-${idx}`} className="h-9" />;
              }
              const isSelected = cell.key === value;
              const isToday = cell.key === todayKey;
              const isPast = cell.key < todayKey;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => selectDate(cell.key)}
                  className={`flex h-9 items-center justify-center rounded-xl text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white shadow-sm'
                      : isToday
                        ? 'bg-fuchsia-50 text-fuchsia-700 ring-1 ring-fuchsia-300 hover:bg-fuchsia-100'
                        : isPast
                          ? 'text-gray-300 hover:bg-gray-50 hover:text-gray-500'
                          : 'text-gray-700 hover:bg-fuchsia-50 hover:text-fuchsia-700'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
