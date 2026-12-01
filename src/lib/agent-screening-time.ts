import { formatDateKey, yerevanDateTimeToUtc } from '@/lib/format';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function normalizeClock(raw: string): string | null {
  const match = raw.trim().match(TIME_RE);
  if (!match) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/** Առանց timezone՝ Երևանի ժամ։ Z կամ ±hh:mm-ով՝ ինչպես գրված է։ */
export function parseAgentDateTime(raw: string): Date | null {
  const text = raw.trim().replace(' ', 'T');
  const zoned = text.match(
    /^(\d{4}-\d{2}-\d{2})T([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(Z|[+-]\d{2}:\d{2})$/
  );
  if (zoned) {
    const iso = `${zoned[1]}T${zoned[2].padStart(2, '0')}:${zoned[3]}:00${zoned[4]}`;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const local = text.match(/^(\d{4}-\d{2}-\d{2})T([01]?\d|2[0-3]):([0-5]\d)/);
  if (!local) return null;
  const date = yerevanDateTimeToUtc(
    local[1],
    `${local[2].padStart(2, '0')}:${local[3]}`
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * date + startTime (HH:mm, Երևան), կամ ամբողջական startTime։
 * endTime չլինելու դեպքում ավարտը՝ սկիզբ + ֆիլմի տևողություն։
 */
export function parseAgentScreeningTimes(input: {
  date?: unknown;
  startTime?: unknown;
  endTime?: unknown;
  durationMinutes: number;
}): { start: Date; end: Date } | { error: string } {
  const date = typeof input.date === 'string' ? input.date.trim() : '';
  const startRaw =
    typeof input.startTime === 'string' ? input.startTime.trim() : '';
  const endRaw = typeof input.endTime === 'string' ? input.endTime.trim() : '';

  let start: Date | null = null;
  let startDateKey = '';

  if (date) {
    if (!DATE_RE.test(date)) {
      return { error: 'date-ը պետք է լինի YYYY-MM-DD' };
    }
    const clock = normalizeClock(startRaw);
    if (!clock) {
      return { error: 'startTime-ը պետք է լինի HH:mm (Երևանի ժամ)' };
    }
    startDateKey = date;
    start = yerevanDateTimeToUtc(date, clock);
  } else if (startRaw) {
    start = parseAgentDateTime(startRaw);
    if (!start) {
      return {
        error: 'startTime-ը պետք է լինի YYYY-MM-DDTHH:mm կամ date + HH:mm',
      };
    }
  } else {
    return { error: 'Պետք է date և startTime, կամ ամբողջական startTime' };
  }

  if (!start || Number.isNaN(start.getTime())) {
    return { error: 'Սկզբի ժամը սխալ է' };
  }

  if (!endRaw) {
    if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
      return { error: 'endTime չկա, իսկ ֆիլմի տևողությունը անհայտ է' };
    }
    return {
      start,
      end: new Date(start.getTime() + input.durationMinutes * 60 * 1000),
    };
  }

  const endClock = normalizeClock(endRaw);
  if (endClock) {
    const dateKey = startDateKey || formatDateKey(start);
    if (!dateKey) return { error: 'Ավարտի օրը որոշել չհաջողվեց' };
    let end = yerevanDateTimeToUtc(dateKey, endClock);
    if (end.getTime() <= start.getTime()) {
      end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    }
    return { start, end };
  }

  const end = parseAgentDateTime(endRaw);
  if (!end) {
    return { error: 'endTime-ը պետք է լինի HH:mm կամ YYYY-MM-DDTHH:mm' };
  }
  if (end.getTime() <= start.getTime()) {
    return { error: 'Ավարտի ժամը պետք է լինի ավելի ուշ, քան սկզբի ժամը' };
  }
  return { start, end };
}
