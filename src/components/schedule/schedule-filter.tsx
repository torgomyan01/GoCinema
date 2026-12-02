'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Check,
  Clock,
  Film,
  MapPin,
  Search,
  SlidersHorizontal,
  Ticket,
  X,
} from 'lucide-react';
import { formatDateKey, formatTimeHy } from '@/lib/format';
import { isOccupiedTicketStatus } from '@/lib/reservation';

/* ------------------------------------------------------------------ */
/* Types + filtering logic                                             */
/* ------------------------------------------------------------------ */

export type DatePreset =
  | 'all'
  | 'today'
  | 'tomorrow'
  | 'weekend'
  | 'week'
  | 'custom';

export type TimeSlot = 'morning' | 'day' | 'evening' | 'night';

export interface ScheduleFilters {
  datePreset: DatePreset;
  /** YYYY-MM-DD (միայն datePreset === 'custom') */
  dateFrom: string;
  dateTo: string;
  movieIds: number[];
  hallIds: number[];
  timeSlots: TimeSlot[];
  onlyAvailable: boolean;
}

export const EMPTY_SCHEDULE_FILTERS: ScheduleFilters = {
  datePreset: 'all',
  dateFrom: '',
  dateTo: '',
  movieIds: [],
  hallIds: [],
  timeSlots: [],
  onlyAvailable: false,
};

export interface FilterableScreening {
  movieId: number;
  hallId: number;
  startTime: Date | string;
  movie?: { id: number; title: string } | null;
  hall?: { id: number; name: string; capacity?: number } | null;
  tickets?: Array<{
    id: number;
    status: string;
    holdUntil?: Date | string | null;
  }>;
}

const TIME_SLOTS: Array<{
  id: TimeSlot;
  label: string;
  hint: string;
  from: number;
  to: number;
}> = [
  { id: 'morning', label: 'Առավոտ', hint: 'մինչև 12:00', from: 0, to: 12 },
  { id: 'day', label: 'Ցերեկ', hint: '12:00 – 17:00', from: 12, to: 17 },
  { id: 'evening', label: 'Երեկո', hint: '17:00 – 21:00', from: 17, to: 21 },
  { id: 'night', label: 'Գիշեր', hint: '21:00-ից հետո', from: 21, to: 24 },
];

const DATE_PRESETS: Array<{ id: DatePreset; label: string }> = [
  { id: 'all', label: 'Բոլոր օրերը' },
  { id: 'today', label: 'Այսօր' },
  { id: 'tomorrow', label: 'Վաղը' },
  { id: 'weekend', label: 'Հանգստյան օրեր' },
  { id: 'week', label: 'Հաջորդ 7 օրը' },
  { id: 'custom', label: 'Ընտրել ժամանակահատված' },
];

function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Ամսաթվի միջակայք (YYYY-MM-DD, Երևանի օրով) կամ null՝ առանց սահմանափակման */
export function getDateRange(
  filters: ScheduleFilters,
  now: Date = new Date()
): { from: string | null; to: string | null } | null {
  const today = formatDateKey(now);
  switch (filters.datePreset) {
    case 'today':
      return { from: today, to: today };
    case 'tomorrow': {
      const t = addDaysToKey(today, 1);
      return { from: t, to: t };
    }
    case 'weekend': {
      const wd = weekdayOfKey(today);
      if (wd === 0) return { from: today, to: today };
      if (wd === 6) return { from: today, to: addDaysToKey(today, 1) };
      const sat = addDaysToKey(today, 6 - wd);
      return { from: sat, to: addDaysToKey(sat, 1) };
    }
    case 'week':
      return { from: today, to: addDaysToKey(today, 6) };
    case 'custom': {
      let from = filters.dateFrom || null;
      let to = filters.dateTo || null;
      if (from && to && from > to) [from, to] = [to, from];
      if (!from && !to) return null;
      return { from, to };
    }
    default:
      return null;
  }
}

export function getSeatsLeft(s: FilterableScreening): number {
  const capacity = s.hall?.capacity ?? 80;
  const busy =
    s.tickets?.filter((t) => isOccupiedTicketStatus(t.status, t.holdUntil))
      .length ?? 0;
  return capacity - busy;
}

function getStartHour(value: Date | string): number {
  const hh = formatTimeHy(value).split(':')[0];
  const n = Number(hh);
  return Number.isFinite(n) ? n : 0;
}

export function countActiveFilters(f: ScheduleFilters): number {
  return (
    (f.datePreset !== 'all' && getDateRange(f) ? 1 : 0) +
    (f.movieIds.length > 0 ? 1 : 0) +
    (f.hallIds.length > 0 ? 1 : 0) +
    (f.timeSlots.length > 0 ? 1 : 0) +
    (f.onlyAvailable ? 1 : 0)
  );
}

export function applyScheduleFilters<T extends FilterableScreening>(
  screenings: T[],
  filters: ScheduleFilters
): T[] {
  const range = getDateRange(filters);
  const slots = TIME_SLOTS.filter((s) => filters.timeSlots.includes(s.id));

  return screenings.filter((s) => {
    if (
      filters.movieIds.length > 0 &&
      !filters.movieIds.includes(s.movie?.id ?? s.movieId)
    ) {
      return false;
    }
    if (
      filters.hallIds.length > 0 &&
      !filters.hallIds.includes(s.hall?.id ?? s.hallId)
    ) {
      return false;
    }
    if (range) {
      const key = formatDateKey(s.startTime);
      if (range.from && key < range.from) return false;
      if (range.to && key > range.to) return false;
    }
    if (slots.length > 0) {
      const h = getStartHour(s.startTime);
      if (!slots.some((slot) => h >= slot.from && h < slot.to)) return false;
    }
    if (filters.onlyAvailable && getSeatsLeft(s) <= 0) return false;
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* UI                                                                  */
/* ------------------------------------------------------------------ */

interface ScheduleFilterProps {
  screenings: FilterableScreening[];
  filters: ScheduleFilters;
  onChange: (filters: ScheduleFilters) => void;
}

function toggleInList<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-all ${
        active
          ? 'border-transparent bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-sm'
          : 'border-gray-200 bg-white text-gray-700 hover:border-purple-300 hover:bg-purple-50'
      }`}
    >
      {active && <Check className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900">
        <span className="text-purple-600">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export default function ScheduleFilter({
  screenings,
  filters,
  onChange,
}: ScheduleFilterProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ScheduleFilters>(filters);
  const [movieSearch, setMovieSearch] = useState('');

  // Ֆիլմերի և դահլիճների ցանկ՝ միայն այն, ինչ իրականում ցուցադրվում է
  const movieOptions = useMemo(() => {
    const map = new Map<number, string>();
    screenings.forEach((s) => {
      const id = s.movie?.id ?? s.movieId;
      if (!map.has(id)) map.set(id, s.movie?.title || `#${id}`);
    });
    return Array.from(map, ([id, title]) => ({ id, title })).sort((a, b) =>
      a.title.localeCompare(b.title, 'hy')
    );
  }, [screenings]);

  const hallOptions = useMemo(() => {
    const map = new Map<number, string>();
    screenings.forEach((s) => {
      const id = s.hall?.id ?? s.hallId;
      if (!map.has(id)) map.set(id, s.hall?.name || `#${id}`);
    });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name, 'hy')
    );
  }, [screenings]);

  const visibleMovies = useMemo(() => {
    const q = movieSearch.trim().toLowerCase();
    if (!q) return movieOptions;
    return movieOptions.filter((m) => m.title.toLowerCase().includes(q));
  }, [movieOptions, movieSearch]);

  const activeCount = countActiveFilters(filters);
  const matchedNow = useMemo(
    () => applyScheduleFilters(screenings, filters).length,
    [screenings, filters]
  );
  const draftMatched = useMemo(
    () => applyScheduleFilters(screenings, draft).length,
    [screenings, draft]
  );

  const openModal = () => {
    setDraft(filters);
    setMovieSearch('');
    setOpen(true);
  };

  const closeModal = () => setOpen(false);

  const applyDraft = () => {
    onChange(draft);
    setOpen(false);
  };

  // Scroll lock + Esc
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const draftCount = countActiveFilters(draft);

  /* Ակտիվ ֆիլտրերի չիպեր (հեռացվող) */
  const activeChips: Array<{ key: string; label: string; remove: () => void }> =
    [];
  if (filters.datePreset !== 'all' && getDateRange(filters)) {
    const range = getDateRange(filters)!;
    const label =
      filters.datePreset === 'custom'
        ? `${range.from ?? '…'} – ${range.to ?? '…'}`
        : DATE_PRESETS.find((p) => p.id === filters.datePreset)?.label ?? '';
    activeChips.push({
      key: 'date',
      label,
      remove: () =>
        onChange({
          ...filters,
          datePreset: 'all',
          dateFrom: '',
          dateTo: '',
        }),
    });
  }
  filters.movieIds.forEach((id) => {
    const title = movieOptions.find((m) => m.id === id)?.title ?? `#${id}`;
    activeChips.push({
      key: `movie-${id}`,
      label: title,
      remove: () =>
        onChange({ ...filters, movieIds: filters.movieIds.filter((v) => v !== id) }),
    });
  });
  filters.hallIds.forEach((id) => {
    const name = hallOptions.find((h) => h.id === id)?.name ?? `#${id}`;
    activeChips.push({
      key: `hall-${id}`,
      label: name,
      remove: () =>
        onChange({ ...filters, hallIds: filters.hallIds.filter((v) => v !== id) }),
    });
  });
  filters.timeSlots.forEach((id) => {
    const slot = TIME_SLOTS.find((s) => s.id === id);
    activeChips.push({
      key: `slot-${id}`,
      label: slot?.label ?? id,
      remove: () =>
        onChange({
          ...filters,
          timeSlots: filters.timeSlots.filter((v) => v !== id),
        }),
    });
  });
  if (filters.onlyAvailable) {
    activeChips.push({
      key: 'available',
      label: 'Ազատ տեղերով',
      remove: () => onChange({ ...filters, onlyAvailable: false }),
    });
  }

  return (
    <>
      {/* Trigger bar */}
      <div className="mb-6 rounded-xl bg-white p-3 shadow-lg sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={openModal}
            className="relative inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:from-purple-700 hover:to-pink-700"
            aria-label="Բացել ֆիլտրը"
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span>Ֆիլտր</span>
            {activeCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-purple-700">
                {activeCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span>
              <span className="font-semibold text-gray-900">{matchedNow}</span>{' '}
              ցուցադրություն
            </span>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={() => onChange(EMPTY_SCHEDULE_FILTERS)}
                className="font-medium text-purple-700 hover:underline"
              >
                Մաքրել
              </button>
            )}
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-purple-50 py-1 pl-3 pr-1.5 text-xs font-medium text-purple-800 ring-1 ring-purple-200"
              >
                <span className="truncate">{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Հեռացնել՝ ${chip.label}`}
                  className="rounded-full p-0.5 hover:bg-purple-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="absolute inset-0 bg-black/50"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Ժամանակացույցի ֆիլտր"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.2 }}
              className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-purple-100 p-2">
                    <SlidersHorizontal className="h-5 w-5 text-purple-600" />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Ֆիլտր</h2>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Փակել"
                  className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
                {/* Date */}
                <Section
                  icon={<Calendar className="h-4 w-4" />}
                  title="Ամսաթիվ"
                >
                  <div className="flex flex-wrap gap-2">
                    {DATE_PRESETS.map((p) => (
                      <Chip
                        key={p.id}
                        active={draft.datePreset === p.id}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            datePreset: p.id,
                            ...(p.id !== 'custom'
                              ? { dateFrom: '', dateTo: '' }
                              : {}),
                          })
                        }
                      >
                        {p.label}
                      </Chip>
                    ))}
                  </div>
                  {draft.datePreset === 'custom' && (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <label className="text-xs font-medium text-gray-600">
                        Սկսած
                        <input
                          type="date"
                          value={draft.dateFrom}
                          max={draft.dateTo || undefined}
                          onChange={(e) =>
                            setDraft({ ...draft, dateFrom: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </label>
                      <label className="text-xs font-medium text-gray-600">
                        Մինչև
                        <input
                          type="date"
                          value={draft.dateTo}
                          min={draft.dateFrom || undefined}
                          onChange={(e) =>
                            setDraft({ ...draft, dateTo: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </label>
                    </div>
                  )}
                </Section>

                {/* Movies */}
                <Section icon={<Film className="h-4 w-4" />} title="Ֆիլմ">
                  {movieOptions.length > 6 && (
                    <div className="relative mb-3">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={movieSearch}
                        onChange={(e) => setMovieSearch(e.target.value)}
                        placeholder="Որոնել ֆիլմ..."
                        className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  )}
                  {movieOptions.length === 0 ? (
                    <p className="text-sm text-gray-400">Ֆիլմեր չկան</p>
                  ) : (
                    <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto pr-1">
                      {visibleMovies.map((m) => (
                        <Chip
                          key={m.id}
                          active={draft.movieIds.includes(m.id)}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              movieIds: toggleInList(draft.movieIds, m.id),
                            })
                          }
                        >
                          {m.title}
                        </Chip>
                      ))}
                      {visibleMovies.length === 0 && (
                        <p className="text-sm text-gray-400">
                          Ոչինչ չի գտնվել
                        </p>
                      )}
                    </div>
                  )}
                </Section>

                {/* Time of day */}
                <Section
                  icon={<Clock className="h-4 w-4" />}
                  title="Սեանսի ժամը"
                >
                  <div className="grid grid-cols-2 gap-2">
                    {TIME_SLOTS.map((slot) => {
                      const active = draft.timeSlots.includes(slot.id);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              timeSlots: toggleInList(
                                draft.timeSlots,
                                slot.id
                              ),
                            })
                          }
                          className={`rounded-xl border px-3 py-2 text-left transition-all ${
                            active
                              ? 'border-purple-500 bg-purple-50 ring-1 ring-purple-300'
                              : 'border-gray-200 bg-white hover:border-purple-300'
                          }`}
                        >
                          <div className="text-sm font-semibold text-gray-900">
                            {slot.label}
                          </div>
                          <div className="text-xs text-gray-500">
                            {slot.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Section>

                {/* Halls */}
                {hallOptions.length > 1 && (
                  <Section
                    icon={<MapPin className="h-4 w-4" />}
                    title="Դահլիճ"
                  >
                    <div className="flex flex-wrap gap-2">
                      {hallOptions.map((h) => (
                        <Chip
                          key={h.id}
                          active={draft.hallIds.includes(h.id)}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              hallIds: toggleInList(draft.hallIds, h.id),
                            })
                          }
                        >
                          {h.name}
                        </Chip>
                      ))}
                    </div>
                  </Section>
                )}

                {/* Availability */}
                <Section
                  icon={<Ticket className="h-4 w-4" />}
                  title="Ազատ տեղեր"
                >
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.onlyAvailable}
                    onClick={() =>
                      setDraft({ ...draft, onlyAvailable: !draft.onlyAvailable })
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-left transition-colors hover:border-purple-300"
                  >
                    <span className="text-sm text-gray-700">
                      Ցույց տալ միայն ազատ տեղերով սեանսները
                    </span>
                    <span
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        draft.onlyAvailable ? 'bg-purple-600' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                          draft.onlyAvailable ? 'left-[22px]' : 'left-0.5'
                        }`}
                      />
                    </span>
                  </button>
                </Section>
              </div>

              {/* Footer */}
              <div className="flex items-center gap-3 border-t border-gray-100 bg-white px-5 py-4">
                <button
                  type="button"
                  onClick={() => setDraft(EMPTY_SCHEDULE_FILTERS)}
                  disabled={draftCount === 0}
                  className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:text-gray-900 disabled:opacity-40"
                >
                  Մաքրել
                </button>
                <button
                  type="button"
                  onClick={applyDraft}
                  className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:from-purple-700 hover:to-pink-700"
                >
                  {draftMatched > 0
                    ? `Ցույց տալ ${draftMatched} ցուցադրություն`
                    : 'Ցուցադրություններ չկան'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
