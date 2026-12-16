'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpDown,
  CalendarDays,
  Check,
  Clock,
  Film,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { formatDateKey } from '@/lib/format';

/* ------------------------------------------------------------------ */
/* Types + filtering logic                                             */
/* ------------------------------------------------------------------ */

export type DurationBucket = 'short' | 'medium' | 'long';
export type MovieSort = 'default' | 'oldest' | 'az' | 'short' | 'long' | 'rating';

export interface MoviesFilters {
  search: string;
  genres: string[];
  ageRatings: string[];
  durations: DurationBucket[];
  years: number[];
  sort: MovieSort;
}

export const EMPTY_MOVIES_FILTERS: MoviesFilters = {
  search: '',
  genres: [],
  ageRatings: [],
  durations: [],
  years: [],
  sort: 'default',
};

export interface FilterableMovie {
  id: number;
  title: string;
  duration: number;
  genre?: string | null;
  ageRating?: string | null;
  rating?: number | null;
  releaseDate: Date | string;
}

const DURATION_BUCKETS: Array<{
  id: DurationBucket;
  label: string;
  hint: string;
  test: (minutes: number) => boolean;
}> = [
  { id: 'short', label: 'Կարճ', hint: 'մինչև 90 րոպե', test: (m) => m < 90 },
  {
    id: 'medium',
    label: 'Միջին',
    hint: '90 – 120 րոպե',
    test: (m) => m >= 90 && m <= 120,
  },
  { id: 'long', label: 'Երկար', hint: '120 րոպեից ավել', test: (m) => m > 120 },
];

const SORT_OPTIONS: Array<{ id: MovieSort; label: string }> = [
  { id: 'default', label: 'Նորերը առաջինը' },
  { id: 'oldest', label: 'Հները առաջինը' },
  { id: 'az', label: 'Անունով (Ա–Ֆ)' },
  { id: 'short', label: 'Ամենակարճը' },
  { id: 'long', label: 'Ամենաերկարը' },
  { id: 'rating', label: 'Ըստ վարկանիշի' },
];

export function splitGenres(genre?: string | null): string[] {
  return genre
    ? genre
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
    : [];
}

function movieYear(m: FilterableMovie): number {
  return Number(formatDateKey(m.releaseDate).slice(0, 4)) || 0;
}

function ageNumber(a: string): number {
  const n = parseInt(a, 10);
  return Number.isFinite(n) ? n : 999;
}

export function countActiveMovieFilters(f: MoviesFilters): number {
  return (
    (f.genres.length > 0 ? 1 : 0) +
    (f.ageRatings.length > 0 ? 1 : 0) +
    (f.durations.length > 0 ? 1 : 0) +
    (f.years.length > 0 ? 1 : 0) +
    (f.sort !== 'default' ? 1 : 0)
  );
}

export function applyMoviesFilters<T extends FilterableMovie>(
  movies: T[],
  f: MoviesFilters
): T[] {
  const q = f.search.trim().toLowerCase();
  const buckets = DURATION_BUCKETS.filter((b) => f.durations.includes(b.id));

  const result = movies.filter((m) => {
    if (q && !m.title.toLowerCase().includes(q)) return false;
    if (f.genres.length > 0) {
      const own = splitGenres(m.genre);
      if (!own.some((g) => f.genres.includes(g))) return false;
    }
    if (f.ageRatings.length > 0) {
      if (!m.ageRating || !f.ageRatings.includes(m.ageRating)) return false;
    }
    if (buckets.length > 0 && !buckets.some((b) => b.test(m.duration))) {
      return false;
    }
    if (f.years.length > 0 && !f.years.includes(movieYear(m))) return false;
    return true;
  });

  const time = (m: T) => new Date(m.releaseDate).getTime() || 0;
  switch (f.sort) {
    case 'oldest':
      return [...result].sort((a, b) => time(a) - time(b));
    case 'az':
      return [...result].sort((a, b) => a.title.localeCompare(b.title, 'hy'));
    case 'short':
      return [...result].sort((a, b) => a.duration - b.duration);
    case 'long':
      return [...result].sort((a, b) => b.duration - a.duration);
    case 'rating':
      return [...result].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    default:
      return [...result].sort((a, b) => time(b) - time(a));
  }
}

/* ------------------------------------------------------------------ */
/* UI                                                                  */
/* ------------------------------------------------------------------ */

export type MovieFilterOptions = {
  genres: string[];
  ageRatings: string[];
  years: number[];
};

interface MoviesFilterProps {
  /** @deprecated Prefer filterOptions — kept for backwards compat */
  movies?: FilterableMovie[];
  filterOptions?: MovieFilterOptions;
  filters: MoviesFilters;
  onChange: (filters: MoviesFilters) => void;
  resultCount: number;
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

export default function MoviesFilter({
  movies = [],
  filterOptions,
  filters,
  onChange,
  resultCount,
}: MoviesFilterProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<MoviesFilters>(filters);

  const genreOptions = useMemo(() => {
    if (filterOptions?.genres?.length) return filterOptions.genres;
    const set = new Set<string>();
    movies.forEach((m) => splitGenres(m.genre).forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'hy'));
  }, [movies, filterOptions]);

  const ageOptions = useMemo(() => {
    if (filterOptions?.ageRatings?.length) return filterOptions.ageRatings;
    const set = new Set<string>();
    movies.forEach((m) => m.ageRating && set.add(m.ageRating));
    return Array.from(set).sort((a, b) => ageNumber(a) - ageNumber(b));
  }, [movies, filterOptions]);

  const yearOptions = useMemo(() => {
    if (filterOptions?.years?.length) return filterOptions.years;
    const set = new Set<number>();
    movies.forEach((m) => {
      const y = movieYear(m);
      if (y) set.add(y);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [movies, filterOptions]);

  const activeCount = countActiveMovieFilters(filters);
  const draftCount = countActiveMovieFilters(draft);
  const hasAnything = activeCount > 0 || filters.search.trim() !== '';

  const openModal = () => {
    setDraft(filters);
    setOpen(true);
  };
  const closeModal = () => setOpen(false);
  const applyDraft = () => {
    onChange({ ...draft, search: filters.search });
    setOpen(false);
  };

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

  /* Ակտիվ ֆիլտրերի չիպեր */
  const chips: Array<{ key: string; label: string; remove: () => void }> = [];
  filters.genres.forEach((g) =>
    chips.push({
      key: `g-${g}`,
      label: g,
      remove: () =>
        onChange({ ...filters, genres: filters.genres.filter((v) => v !== g) }),
    })
  );
  filters.ageRatings.forEach((a) =>
    chips.push({
      key: `a-${a}`,
      label: a,
      remove: () =>
        onChange({
          ...filters,
          ageRatings: filters.ageRatings.filter((v) => v !== a),
        }),
    })
  );
  filters.durations.forEach((d) =>
    chips.push({
      key: `d-${d}`,
      label: DURATION_BUCKETS.find((b) => b.id === d)?.label ?? d,
      remove: () =>
        onChange({
          ...filters,
          durations: filters.durations.filter((v) => v !== d),
        }),
    })
  );
  filters.years.forEach((y) =>
    chips.push({
      key: `y-${y}`,
      label: String(y),
      remove: () =>
        onChange({ ...filters, years: filters.years.filter((v) => v !== y) }),
    })
  );
  if (filters.sort !== 'default') {
    chips.push({
      key: 'sort',
      label: SORT_OPTIONS.find((s) => s.id === filters.sort)?.label ?? '',
      remove: () => onChange({ ...filters, sort: 'default' }),
    });
  }

  return (
    <>
      <div className="mb-8 rounded-xl bg-white p-3 shadow-lg sm:p-5">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Փնտրել ֆիլմ..."
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-12 pr-10 text-gray-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, search: '' })}
                aria-label="Մաքրել որոնումը"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openModal}
            aria-label="Բացել ֆիլտրը"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-3 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:from-purple-700 hover:to-pink-700 sm:px-4"
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span className="hidden sm:inline">Ֆիլտր</span>
            {activeCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-purple-700">
                {activeCount}
              </span>
            )}
          </button>
        </div>

        {(chips.length > 0 || hasAnything) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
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
            <span className="ml-auto text-sm text-gray-500">
              <span className="font-semibold text-gray-900">{resultCount}</span>{' '}
              ֆիլմ
            </span>
            {hasAnything && (
              <button
                type="button"
                onClick={() => onChange(EMPTY_MOVIES_FILTERS)}
                className="text-sm font-medium text-purple-700 hover:underline"
              >
                Մաքրել
              </button>
            )}
          </div>
        )}
      </div>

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
              aria-label="Ֆիլմերի ֆիլտր"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.2 }}
              className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl"
            >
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

              <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
                <Section icon={<Film className="h-4 w-4" />} title="Ժանր">
                  {genreOptions.length === 0 ? (
                    <p className="text-sm text-gray-400">Ժանրեր չկան</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {genreOptions.map((g) => (
                        <Chip
                          key={g}
                          active={draft.genres.includes(g)}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              genres: toggleInList(draft.genres, g),
                            })
                          }
                        >
                          {g}
                        </Chip>
                      ))}
                    </div>
                  )}
                </Section>

                {ageOptions.length > 0 && (
                  <Section
                    icon={<ShieldCheck className="h-4 w-4" />}
                    title="Տարիքային սահմանափակում"
                  >
                    <div className="flex flex-wrap gap-2">
                      {ageOptions.map((a) => (
                        <Chip
                          key={a}
                          active={draft.ageRatings.includes(a)}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              ageRatings: toggleInList(draft.ageRatings, a),
                            })
                          }
                        >
                          {a}
                        </Chip>
                      ))}
                    </div>
                  </Section>
                )}

                <Section
                  icon={<Clock className="h-4 w-4" />}
                  title="Տևողություն"
                >
                  <div className="grid grid-cols-3 gap-2">
                    {DURATION_BUCKETS.map((b) => {
                      const active = draft.durations.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              durations: toggleInList(draft.durations, b.id),
                            })
                          }
                          className={`rounded-xl border px-2 py-2 text-left transition-all ${
                            active
                              ? 'border-purple-500 bg-purple-50 ring-1 ring-purple-300'
                              : 'border-gray-200 bg-white hover:border-purple-300'
                          }`}
                        >
                          <div className="text-sm font-semibold text-gray-900">
                            {b.label}
                          </div>
                          <div className="text-[11px] leading-tight text-gray-500">
                            {b.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Section>

                {yearOptions.length > 1 && (
                  <Section
                    icon={<CalendarDays className="h-4 w-4" />}
                    title="Թողարկման տարի"
                  >
                    <div className="flex flex-wrap gap-2">
                      {yearOptions.map((y) => (
                        <Chip
                          key={y}
                          active={draft.years.includes(y)}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              years: toggleInList(draft.years, y),
                            })
                          }
                        >
                          {y}
                        </Chip>
                      ))}
                    </div>
                  </Section>
                )}

                <Section
                  icon={<ArrowUpDown className="h-4 w-4" />}
                  title="Դասավորել"
                >
                  <div className="flex flex-wrap gap-2">
                    {SORT_OPTIONS.map((s) => (
                      <Chip
                        key={s.id}
                        active={draft.sort === s.id}
                        onClick={() => setDraft({ ...draft, sort: s.id })}
                      >
                        {s.label}
                      </Chip>
                    ))}
                  </div>
                </Section>
              </div>

              <div className="flex items-center gap-3 border-t border-gray-100 bg-white px-5 py-4">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...EMPTY_MOVIES_FILTERS, search: filters.search })
                  }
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
                  Կիրառել ֆիլտրը
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
