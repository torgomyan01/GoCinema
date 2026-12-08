'use client';

import { useEffect, useRef } from 'react';
import { formatDateKey } from '@/lib/format';

export type ScheduleDayItem = {
  key: string;
  date: Date;
  count: number;
};

const SHORT_WEEKDAYS = ['Կիր', 'Երկ', 'Երք', 'Չրք', 'Հնգ', 'Ուրբ', 'Շբթ'] as const;

function shortWeekday(date: Date): string {
  // Երևանի շաբաթվա օր՝ date-ը արդեն Երևանի կեսօր է (T12:00+04:00)
  return SHORT_WEEKDAYS[date.getUTCDay()];
}

function dayLabel(key: string, todayKey: string, tomorrowKey: string): string {
  if (key === todayKey) return 'Այսօր';
  if (key === tomorrowKey) return 'Վաղը';
  return shortWeekday(new Date(`${key}T12:00:00+04:00`));
}

interface ScheduleDayStripProps {
  days: ScheduleDayItem[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

export default function ScheduleDayStrip({
  days,
  selectedKey,
  onSelect,
}: ScheduleDayStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const todayKey = formatDateKey(new Date());
  const tomorrow = new Date(`${todayKey}T12:00:00+04:00`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowKey = formatDateKey(tomorrow);

  useEffect(() => {
    if (!selectedKey || !scrollerRef.current) return;
    const el = scrollerRef.current.querySelector<HTMLElement>(
      `[data-day="${selectedKey}"]`
    );
    el?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [selectedKey]);

  if (days.length === 0) return null;

  return (
    <div className="sticky top-[4.25rem] z-20 -mx-4 border-b border-gray-200/80 bg-white/95 px-4 py-3 backdrop-blur sm:top-[4.5rem] sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
      <div
        ref={scrollerRef}
        className="flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {days.map((day) => {
          const selected = selectedKey === day.key;
          const isToday = day.key === todayKey;
          return (
            <button
              key={day.key}
              type="button"
              data-day={day.key}
              onClick={() => onSelect(day.key)}
              aria-pressed={selected}
              className={`min-w-[4.75rem] shrink-0 rounded-2xl border px-3 py-2.5 text-center transition ${
                selected
                  ? 'border-red-600 bg-red-600 text-white shadow-md shadow-red-200'
                  : isToday
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50'
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide">
                {dayLabel(day.key, todayKey, tomorrowKey)}
              </div>
              <div className="mt-0.5 text-xl font-black tabular-nums">
                {day.date.getUTCDate()}
              </div>
              <div
                className={`mt-0.5 text-[10px] ${
                  selected ? 'text-red-100' : 'text-gray-400'
                }`}
              >
                {day.count > 0 ? `${day.count} սեանս` : '—'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
