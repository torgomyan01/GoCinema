'use client';

import { useEffect, useMemo, useState } from 'react';
import CleanSelect from '@/components/ui/clean-select';

interface CleanTimeInputProps {
  value: string; // HH:mm կամ ''
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  /** Րոպեների քայլ՝ լռելյայն 5 */
  minuteStep?: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseClock(value: string): { hour: string; minute: string } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value || '').trim());
  if (!match) return { hour: '', minute: '' };
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (
    !Number.isFinite(h) ||
    !Number.isFinite(m) ||
    h < 0 ||
    h > 23 ||
    m < 0 ||
    m > 59
  ) {
    return { hour: '', minute: '' };
  }
  return { hour: pad2(h), minute: pad2(m) };
}

export default function CleanTimeInput({
  value,
  onChange,
  disabled = false,
  className = '',
  minuteStep = 5,
}: CleanTimeInputProps) {
  const parsed = parseClock(value);
  const [hour, setHour] = useState(parsed.hour);
  const [minute, setMinute] = useState(parsed.minute);

  useEffect(() => {
    const next = parseClock(value);
    setHour(next.hour);
    setMinute(next.minute);
  }, [value]);

  const hourOptions = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        value: pad2(i),
        label: pad2(i),
      })),
    []
  );

  const minuteOptions = useMemo(() => {
    const step = Math.min(30, Math.max(1, Math.round(minuteStep)));
    const opts: { value: string; label: string }[] = [];
    for (let m = 0; m < 60; m += step) {
      opts.push({ value: pad2(m), label: pad2(m) });
    }
    if (minute && !opts.some((o) => o.value === minute)) {
      opts.push({ value: minute, label: minute });
      opts.sort((a, b) => Number(a.value) - Number(b.value));
    }
    return opts;
  }, [minute, minuteStep]);

  const commit = (nextHour: string, nextMinute: string) => {
    setHour(nextHour);
    setMinute(nextMinute);
    if (nextHour && nextMinute) {
      onChange(`${nextHour}:${nextMinute}`);
      return;
    }
    onChange('');
  };

  return (
    <div
      className={`grid grid-cols-[1fr_auto_1fr] items-center gap-2 ${className}`}
    >
      <CleanSelect
        value={hour}
        options={hourOptions}
        onChange={(h) => commit(h, h && !minute ? '00' : minute)}
        placeholder="Ժամ"
        disabled={disabled}
      />
      <span className="text-sm font-bold text-gray-400" aria-hidden>
        :
      </span>
      <CleanSelect
        value={minute}
        options={minuteOptions}
        onChange={(m) => commit(hour, m)}
        placeholder="Րոպե"
        disabled={disabled || !hour}
      />
    </div>
  );
}
