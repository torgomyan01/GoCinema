'use client';

import Link from 'next/link';
import { Film } from 'lucide-react';
import SmartImage from '@/components/ui/smart-image';
import { SITE_URL } from '@/utils/consts';
import { formatPrice, formatTimeHy } from '@/lib/format';
import { ageRatingClasses } from '@/lib/age-rating';

export type ScheduleSessionChip = {
  id: number;
  startTime: Date | string;
  basePrice: number;
  seatsLeft: number;
  isPast: boolean;
};

export type ScheduleMovieGroup = {
  movieId: number;
  title: string;
  slug?: string | null;
  image?: string | null;
  duration: number;
  ageRating?: string | null;
  sessions: ScheduleSessionChip[];
};

function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}ր`;
  if (m === 0) return `${h}ժ`;
  return `${h}ժ ${m}ր`;
}

interface ScheduleMovieRowProps {
  group: ScheduleMovieGroup;
  onBook: (e: React.MouseEvent, screeningId: number) => void;
}

export default function ScheduleMovieRow({
  group,
  onBook,
}: ScheduleMovieRowProps) {
  const movieUrl = SITE_URL.MOVIE_DETAIL(group.slug || group.movieId);

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex gap-3 sm:gap-4">
        <Link
          href={movieUrl}
          className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:h-28 sm:w-[4.75rem]"
        >
          {group.image ? (
            <SmartImage
              src={group.image}
              alt={group.title}
              fill
              variant="poster"
              className="object-cover"
              sizes="76px"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-gray-300">
              <Film className="h-7 w-7" />
            </div>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start gap-2">
            <Link href={movieUrl} className="min-w-0 flex-1">
              <h3 className="text-base font-bold leading-snug text-gray-900 hover:text-red-700 sm:text-lg">
                {group.title}
              </h3>
            </Link>
            {group.ageRating && (
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${ageRatingClasses(
                  group.ageRating
                )}`}
              >
                {group.ageRating}
              </span>
            )}
          </div>
          {group.duration > 0 && (
            <p className="mt-1 text-xs text-gray-500 sm:text-sm">
              {formatDuration(group.duration)}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {group.sessions.map((session) => {
              const soldOut = session.seatsLeft <= 0;
              const low = !soldOut && session.seatsLeft <= 10;
              const disabled = soldOut || session.isPast;
              const time = formatTimeHy(session.startTime);

              if (disabled) {
                return (
                  <span
                    key={session.id}
                    title={
                      session.isPast
                        ? 'Սեանսն ավարտվել է'
                        : 'Տոմսեր չեն մնացել'
                    }
                    className="inline-flex min-w-[5.5rem] flex-col items-center rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-center opacity-55"
                  >
                    <span className="text-sm font-bold tabular-nums text-gray-500">
                      {time}
                    </span>
                    <span className="text-[11px] text-gray-400">
                      {session.isPast ? 'Անցած' : 'Վաճառված'}
                    </span>
                  </span>
                );
              }

              return (
                <Link
                  key={session.id}
                  href={SITE_URL.BOOKING(session.id)}
                  onClick={(e) => onBook(e, session.id)}
                  className={`inline-flex min-w-[5.5rem] flex-col items-center rounded-xl border px-3 py-2 text-center transition ${
                    low
                      ? 'border-amber-300 bg-amber-50 hover:border-amber-400 hover:bg-amber-100'
                      : 'border-red-200 bg-red-50 hover:border-red-400 hover:bg-red-100'
                  }`}
                >
                  <span className="text-sm font-bold tabular-nums text-gray-900">
                    {time}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      low ? 'text-amber-700' : 'text-red-700'
                    }`}
                  >
                    {formatPrice(session.basePrice)} ֏
                  </span>
                  <span
                    className={`text-[10px] ${
                      low ? 'text-amber-600' : 'text-gray-500'
                    }`}
                  >
                    {low ? `${session.seatsLeft} տեղ` : 'Ամրագրել'}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}
