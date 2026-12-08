'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Clock, Film, Search, Ticket, X } from 'lucide-react';
import { formatTimeHy } from '@/lib/format';
import { isOccupiedTicketStatus } from '@/lib/reservation';

export type TimeSlot = 'morning' | 'day' | 'evening' | 'night';

export interface ScheduleFilters {
  /** Մեկ ֆիլմ, կամ null՝ բոլորը */
  movieId: number | null;
  timeSlots: TimeSlot[];
  onlyAvailable: boolean;
}

export const EMPTY_SCHEDULE_FILTERS: ScheduleFilters = {
  movieId: null,
  timeSlots: [],
  onlyAvailable: false,
};

export interface FilterableScreening {
  movieId: number;
  hallId?: number;
  startTime: Date | string;
  movie?: { id: number; title: string } | null;
  hall?: { id: number; name: string; capacity?: number } | null;
  tickets?: Array<{
    id: number;
    status: string;
    holdUntil?: Date | string | null;
  }>;
}

export const TIME_SLOTS: Array<{
  id: TimeSlot;
  label: string;
  hint: string;
  from: number;
  to: number;
}> = [
  { id: 'morning', label: 'Առավոտ', hint: 'մինչև 12:00', from: 0, to: 12 },
  { id: 'day', label: 'Ցերեկ', hint: '12:00 – 17:00', from: 12, to: 17 },
  { id: 'evening', label: 'Երեկո', hint: '17:00 – 21:00', from: 17, to: 21 },
  { id: 'night', label: 'Գիշեր', hint: '21:00-ից', from: 21, to: 24 },
];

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
    (f.movieId != null ? 1 : 0) +
    (f.timeSlots.length > 0 ? 1 : 0) +
    (f.onlyAvailable ? 1 : 0)
  );
}

export function applyScheduleFilters<T extends FilterableScreening>(
  screenings: T[],
  filters: ScheduleFilters
): T[] {
  const slots = TIME_SLOTS.filter((s) => filters.timeSlots.includes(s.id));

  return screenings.filter((s) => {
    if (
      filters.movieId != null &&
      (s.movie?.id ?? s.movieId) !== filters.movieId
    ) {
      return false;
    }
    if (slots.length > 0) {
      const h = getStartHour(s.startTime);
      if (!slots.some((slot) => h >= slot.from && h < slot.to)) return false;
    }
    if (filters.onlyAvailable && getSeatsLeft(s) <= 0) return false;
    return true;
  });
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
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? 'border-red-600 bg-red-600 text-white'
          : 'border-gray-200 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50'
      }`}
    >
      {active && <Check className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

interface ScheduleFilterProps {
  screenings: FilterableScreening[];
  filters: ScheduleFilters;
  onChange: (filters: ScheduleFilters) => void;
}

export default function ScheduleFilter({
  screenings,
  filters,
  onChange,
}: ScheduleFilterProps) {
  const [movieOpen, setMovieOpen] = useState(false);
  const [movieSearch, setMovieSearch] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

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

  const selectedMovie = useMemo(
    () => movieOptions.find((m) => m.id === filters.movieId) ?? null,
    [movieOptions, filters.movieId]
  );

  const visibleMovies = useMemo(() => {
    const q = movieSearch.trim().toLowerCase();
    if (!q) return movieOptions;
    return movieOptions.filter((m) => m.title.toLowerCase().includes(q));
  }, [movieOptions, movieSearch]);

  const activeCount = countActiveFilters(filters);

  useEffect(() => {
    if (!movieOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (!pickerRef.current?.contains(e.target as Node)) {
        setMovieOpen(false);
        setMovieSearch('');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMovieOpen(false);
        setMovieSearch('');
      }
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [movieOpen]);

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1" ref={pickerRef}>
          <button
            type="button"
            aria-expanded={movieOpen}
            aria-haspopup="listbox"
            onClick={() => {
              setMovieOpen((v) => !v);
              setMovieSearch('');
            }}
            className={`flex h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-sm transition-colors ${
              selectedMovie
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-gray-200 bg-gray-50 text-gray-800 hover:border-red-300 hover:bg-white'
            }`}
          >
            <Film className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0 flex-1 truncate font-medium">
              {selectedMovie ? selectedMovie.title : 'Բոլոր ֆիլմերը'}
            </span>
            {selectedMovie ? (
              <span
                role="button"
                tabIndex={0}
                aria-label="Մաքրել ֆիլմի ֆիլտրը"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange({ ...filters, movieId: null });
                  setMovieOpen(false);
                  setMovieSearch('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange({ ...filters, movieId: null });
                  }
                }}
                className="rounded-full p-0.5 text-red-600 hover:bg-red-100"
              >
                <X className="h-4 w-4" />
              </span>
            ) : (
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
                  movieOpen ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          {movieOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+0.35rem)] z-30 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
              <div className="border-b border-gray-100 p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    autoFocus
                    type="search"
                    value={movieSearch}
                    onChange={(e) => setMovieSearch(e.target.value)}
                    placeholder="Որոնել ֆիլմ..."
                    className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 pl-8 pr-3 text-sm text-gray-900 outline-none focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-200"
                  />
                </div>
              </div>
              <ul
                role="listbox"
                className="max-h-56 overflow-y-auto py-1"
              >
                <li>
                  <button
                    type="button"
                    role="option"
                    aria-selected={filters.movieId == null}
                    onClick={() => {
                      onChange({ ...filters, movieId: null });
                      setMovieOpen(false);
                      setMovieSearch('');
                    }}
                    className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm ${
                      filters.movieId == null
                        ? 'bg-red-50 font-semibold text-red-800'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Բոլոր ֆիլմերը
                    {filters.movieId == null && (
                      <Check className="ml-auto h-4 w-4" />
                    )}
                  </button>
                </li>
                {visibleMovies.map((m) => {
                  const active = filters.movieId === m.id;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          onChange({ ...filters, movieId: m.id });
                          setMovieOpen(false);
                          setMovieSearch('');
                        }}
                        className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm ${
                          active
                            ? 'bg-red-50 font-semibold text-red-800'
                            : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">{m.title}</span>
                        {active && <Check className="h-4 w-4 shrink-0" />}
                      </button>
                    </li>
                  );
                })}
                {visibleMovies.length === 0 && (
                  <li className="px-3 py-3 text-sm text-gray-400">
                    Ոչինչ չի գտնվել
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-pressed={filters.onlyAvailable}
          onClick={() =>
            onChange({ ...filters, onlyAvailable: !filters.onlyAvailable })
          }
          className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
            filters.onlyAvailable
              ? 'border-red-600 bg-red-600 text-white'
              : 'border-gray-200 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50'
          }`}
        >
          <Ticket className="h-4 w-4" />
          Ազատ տեղերով
        </button>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setMovieSearch('');
              setMovieOpen(false);
              onChange(EMPTY_SCHEDULE_FILTERS);
            }}
            className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800"
          >
            <X className="h-4 w-4" />
            Մաքրել
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
          <Clock className="h-3.5 w-3.5" />
          Ժամ
        </span>
        {TIME_SLOTS.map((slot) => (
          <Chip
            key={slot.id}
            active={filters.timeSlots.includes(slot.id)}
            onClick={() =>
              onChange({
                ...filters,
                timeSlots: toggleInList(filters.timeSlots, slot.id),
              })
            }
          >
            {slot.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}
