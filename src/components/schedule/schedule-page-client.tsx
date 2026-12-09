'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, ChevronRight, Film, LogIn, UserPlus, X } from 'lucide-react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import ScheduleFilter, {
  EMPTY_SCHEDULE_FILTERS,
  applyScheduleFilters,
  countActiveFilters,
  getSeatsLeft,
  type ScheduleFilters,
} from './schedule-filter';
import ScheduleDayStrip, {
  type ScheduleDayItem,
} from './schedule-day-strip';
import ScheduleMovieRow, {
  type ScheduleMovieGroup,
} from './schedule-movie-row';
import { getScreenings } from '@/app/actions/screenings';
import { SITE_URL } from '@/utils/consts';
import { formatDateHy, formatDateKey } from '@/lib/format';

interface Screening {
  id: number;
  movieId: number;
  hallId: number;
  startTime: Date | string;
  endTime: Date | string;
  basePrice: number;
  movie?: {
    id: number;
    title: string;
    slug?: string | null;
    image?: string | null;
    duration: number;
    ageRating?: string | null;
  };
  hall?: {
    id: number;
    name: string;
    capacity: number;
  };
  tickets?: Array<{
    id: number;
    status: string;
    holdUntil?: Date | string | null;
  }>;
}

const SELECTED_DAY_STORAGE_KEY = 'gocinema-schedule-selected-day';
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function readPersistedDayKey(): string | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = new URLSearchParams(window.location.search).get('day');
  if (fromUrl && DATE_KEY_RE.test(fromUrl)) return fromUrl;
  try {
    const fromStorage = sessionStorage.getItem(SELECTED_DAY_STORAGE_KEY);
    if (fromStorage && DATE_KEY_RE.test(fromStorage)) return fromStorage;
  } catch {
    // ignore storage errors
  }
  return null;
}

function persistDayKey(dayKey: string) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(SELECTED_DAY_STORAGE_KEY, dayKey);
  } catch {
    // ignore storage errors
  }
  const url = new URL(window.location.href);
  if (url.searchParams.get('day') !== dayKey) {
    url.searchParams.set('day', dayKey);
    window.history.replaceState(window.history.state, '', url.toString());
  }
}

function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

function isSessionPast(startTime: Date | string, endTime: Date | string): boolean {
  const end = new Date(endTime);
  if (!Number.isNaN(end.getTime()) && end.getTime() <= Date.now()) return true;
  const start = new Date(startTime);
  return !Number.isNaN(start.getTime()) && start.getTime() < Date.now();
}

function ScheduleSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl border border-gray-100 bg-white p-4"
        >
          <div className="flex gap-4">
            <div className="h-24 w-16 rounded-lg bg-gray-100 sm:h-28 sm:w-[4.75rem]" />
            <div className="min-w-0 flex-1 space-y-3 pt-1">
              <div className="h-5 w-2/3 rounded bg-gray-100" />
              <div className="h-3 w-20 rounded bg-gray-100" />
              <div className="flex gap-2">
                <div className="h-14 w-20 rounded-xl bg-gray-100" />
                <div className="h-14 w-20 rounded-xl bg-gray-100" />
                <div className="h-14 w-20 rounded-xl bg-gray-100" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SchedulePageClient() {
  const { data: session, status } = useSession();
  const [filters, setFilters] = useState<ScheduleFilters>(
    EMPTY_SCHEDULE_FILTERS
  );
  const [allScreenings, setAllScreenings] = useState<Screening[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const todayStart = new Date(
          `${formatDateKey(new Date())}T00:00:00+04:00`
        );
        const screeningsResult = await getScreenings(todayStart);
        if (screeningsResult.success && screeningsResult.screenings) {
          setAllScreenings(screeningsResult.screenings as Screening[]);
        }
      } catch (err) {
        console.error('Error loading schedule data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    void loadData();
  }, []);

  const todayKey = formatDateKey(new Date());

  const filteredScreenings = useMemo(
    () => applyScheduleFilters(allScreenings, filters),
    [allScreenings, filters]
  );

  const activeFilterCount = countActiveFilters(filters);

  const screeningsByDate = useMemo(() => {
    const grouped: Record<string, Screening[]> = {};
    filteredScreenings.forEach((screening) => {
      const dateKey = formatDateKey(screening.startTime);
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(screening);
    });
    Object.values(grouped).forEach((list) => {
      list.sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      );
    });
    return grouped;
  }, [filteredScreenings]);

  const days: ScheduleDayItem[] = useMemo(() => {
    return Object.keys(screeningsByDate)
      .filter((key) => key >= todayKey)
      .sort()
      .map((key) => ({
        key,
        date: new Date(`${key}T12:00:00+04:00`),
        count: screeningsByDate[key]?.length ?? 0,
      }));
  }, [screeningsByDate, todayKey]);

  const handleSelectDay = (dayKey: string) => {
    setSelectedDayKey(dayKey);
    persistDayKey(dayKey);
  };

  useEffect(() => {
    if (days.length === 0) {
      setSelectedDayKey(null);
      return;
    }
    setSelectedDayKey((prev) => {
      if (prev && days.some((d) => d.key === prev)) return prev;
      const saved = readPersistedDayKey();
      if (saved && days.some((d) => d.key === saved)) return saved;
      const today = days.find((d) => d.key === todayKey);
      return today?.key ?? days[0].key;
    });
  }, [days, todayKey]);

  const selectedDayScreenings = selectedDayKey
    ? screeningsByDate[selectedDayKey] || []
    : [];

  const movieGroups: ScheduleMovieGroup[] = useMemo(() => {
    const map = new Map<number, ScheduleMovieGroup>();
    selectedDayScreenings.forEach((screening) => {
      const movieId = screening.movie?.id ?? screening.movieId;
      let group = map.get(movieId);
      if (!group) {
        group = {
          movieId,
          title: screening.movie?.title || 'Անհայտ ֆիլմ',
          slug: screening.movie?.slug,
          image: screening.movie?.image,
          duration: screening.movie?.duration || 0,
          ageRating: screening.movie?.ageRating,
          sessions: [],
        };
        map.set(movieId, group);
      }
      group.sessions.push({
        id: screening.id,
        startTime: screening.startTime,
        basePrice: screening.basePrice,
        seatsLeft: getSeatsLeft(screening),
        isPast: isSessionPast(screening.startTime, screening.endTime),
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      const aTime = new Date(a.sessions[0]?.startTime || 0).getTime();
      const bTime = new Date(b.sessions[0]?.startTime || 0).getTime();
      return aTime - bTime;
    });
  }, [selectedDayScreenings]);

  const nextDayWithScreenings = useMemo(() => {
    if (!selectedDayKey) return null;
    return days.find((d) => d.key > selectedDayKey) ?? null;
  }, [days, selectedDayKey]);

  const handleBookingClick = (e: React.MouseEvent) => {
    if (status !== 'authenticated' || !session) {
      e.preventDefault();
      setShowLoginModal(true);
    }
  };

  const selectedDayLabel = selectedDayKey
    ? selectedDayKey === todayKey
      ? 'Այսօր'
      : selectedDayKey === addDaysToKey(todayKey, 1)
        ? 'Վաղը'
        : formatDateHy(`${selectedDayKey}T12:00:00+04:00`, { weekday: true })
    : '';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white pb-20 pt-24">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 text-center sm:mb-8"
        >
          <div className="mb-3 inline-flex items-center gap-2">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-red-600" />
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-red-600 sm:text-sm">
              Սեանսներ
            </span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-red-600" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl md:text-5xl">
            Ժամանակացույց
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-base text-gray-500 sm:text-lg">
            Ընտրեք օրը, ֆիլմը և հարմար ժամը
          </p>
        </motion.div>

        <div className="mx-auto max-w-3xl space-y-4">
          {!isLoading && (
            <ScheduleDayStrip
              days={days}
              selectedKey={selectedDayKey}
              onSelect={handleSelectDay}
            />
          )}

          <ScheduleFilter
            screenings={allScreenings}
            filters={filters}
            onChange={setFilters}
          />

          {isLoading ? (
            <ScheduleSkeleton />
          ) : days.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white px-4 py-16 text-center">
              <Film className="mx-auto mb-3 h-12 w-12 text-gray-300" />
              <p className="text-lg font-semibold text-gray-800">
                Ցուցադրություններ չեն գտնվել
              </p>
              <p className="mt-1 text-sm text-gray-500">
                {activeFilterCount > 0
                  ? 'Փորձեք փոխել ֆիլտրերը'
                  : 'Այս պահին առաջիկա սեանսներ չկան'}
              </p>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_SCHEDULE_FILTERS)}
                  className="mt-4 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Մաքրել ֆիլտրերը
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 px-0.5">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-gray-900">
                    {selectedDayLabel}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {movieGroups.length} ֆիլմ · {selectedDayScreenings.length}{' '}
                    սեանս
                  </p>
                </div>
                <Calendar className="h-5 w-5 shrink-0 text-gray-300" />
              </div>

              {movieGroups.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white px-4 py-14 text-center">
                  <Film className="mx-auto mb-3 h-10 w-10 text-gray-300" />
                  <p className="font-semibold text-gray-800">
                    Այս օրվա ցուցադրություններ չկան
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    {activeFilterCount > 0
                      ? 'Փոխեք ֆիլտրերը կամ ընտրեք այլ օր'
                      : 'Ընտրեք հաջորդ օրը'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setFilters(EMPTY_SCHEDULE_FILTERS)}
                        className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Մաքրել ֆիլտրերը
                      </button>
                    )}
                    {nextDayWithScreenings && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectDay(nextDayWithScreenings.key)
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                      >
                        Հաջորդ օրը
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {movieGroups.map((group) => (
                    <ScheduleMovieRow
                      key={group.movieId}
                      group={group}
                      onBook={handleBookingClick}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <AnimatePresence>
          {showLoginModal && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowLoginModal(false)}
                className="fixed inset-0 z-50 bg-black/50"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                onClick={() => setShowLoginModal(false)}
              >
                <div
                  className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-red-100 p-2">
                        <Film className="h-5 w-5 text-red-600" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-900">
                        Գրանցում պահանջվում է
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLoginModal(false)}
                      className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="mb-6 text-gray-600">
                    Տոմս ամրագրելու համար մուտք գործեք կամ ստեղծեք հաշիվ։
                  </p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Link
                      href={SITE_URL.REGISTER}
                      onClick={() => setShowLoginModal(false)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700"
                    >
                      <UserPlus className="h-5 w-5" />
                      Գրանցվել
                    </Link>
                    <Link
                      href={SITE_URL.LOGIN}
                      onClick={() => setShowLoginModal(false)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-red-600 px-5 py-3 font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogIn className="h-5 w-5" />
                      Մուտք գործել
                    </Link>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
