import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MoviesFilters } from '@/components/movies/movies-filter';
import { moviesFiltersToSearchParams } from '@/lib/movies-query';

interface MoviesPaginationProps {
  page: number;
  totalPages: number;
  filters: MoviesFilters;
  /** Path without query, e.g. /movies */
  basePath?: string;
}

function hrefForPage(
  basePath: string,
  filters: MoviesFilters,
  page: number
): string {
  const params = moviesFiltersToSearchParams(filters, page);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export default function MoviesPagination({
  page,
  totalPages,
  filters,
  basePath = '/movies',
}: MoviesPaginationProps) {
  if (totalPages <= 1) return null;

  const windowSize = 5;
  let start = Math.max(1, page - Math.floor(windowSize / 2));
  let end = Math.min(totalPages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);

  const pages: number[] = [];
  for (let p = start; p <= end; p++) pages.push(p);

  const link = (p: number) => hrefForPage(basePath, filters, p);

  const btn =
    'inline-flex h-10 min-w-10 items-center justify-center rounded-lg border text-sm font-semibold transition-colors';
  const idle = `${btn} border-gray-200 bg-white text-gray-700 hover:border-purple-300 hover:bg-purple-50`;
  const active = `${btn} border-transparent bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-sm`;
  const disabled = `${btn} pointer-events-none border-gray-100 bg-gray-50 text-gray-300`;

  return (
    <nav
      aria-label="Ֆիլմերի էջեր"
      className="mt-8 flex flex-wrap items-center justify-center gap-2"
    >
      {page > 1 ? (
        <Link
          href={link(page - 1)}
          className={idle}
          aria-label="Նախորդ էջ"
          rel="prev"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
      ) : (
        <span className={disabled} aria-hidden>
          <ChevronLeft className="h-4 w-4" />
        </span>
      )}

      {start > 1 && (
        <>
          <Link href={link(1)} className={idle}>
            1
          </Link>
          {start > 2 && (
            <span className="px-1 text-gray-400" aria-hidden>
              …
            </span>
          )}
        </>
      )}

      {pages.map((p) => (
        <Link
          key={p}
          href={link(p)}
          className={p === page ? active : idle}
          aria-current={p === page ? 'page' : undefined}
        >
          {p}
        </Link>
      ))}

      {end < totalPages && (
        <>
          {end < totalPages - 1 && (
            <span className="px-1 text-gray-400" aria-hidden>
              …
            </span>
          )}
          <Link href={link(totalPages)} className={idle}>
            {totalPages}
          </Link>
        </>
      )}

      {page < totalPages ? (
        <Link
          href={link(page + 1)}
          className={idle}
          aria-label="Հաջորդ էջ"
          rel="next"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span className={disabled} aria-hidden>
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}

/** Absolute URLs for <link rel="prev|next"> / canonical in <head>. */
export function moviesPageUrls(
  filters: MoviesFilters,
  page: number,
  totalPages: number,
  origin: string,
  basePath = '/movies'
) {
  const abs = (p: number) => {
    const path = hrefForPage(basePath, filters, p);
    return `${origin.replace(/\/$/, '')}${path}`;
  };

  const hasFacet =
    filters.search.trim() !== '' ||
    filters.genres.length > 0 ||
    filters.ageRatings.length > 0 ||
    filters.durations.length > 0 ||
    filters.years.length > 0 ||
    filters.sort !== 'default';

  return {
    canonical: abs(page),
    prev: page > 1 ? abs(page - 1) : null,
    next: page < totalPages ? abs(page + 1) : null,
    /** Filter/search result pages should not compete with the main catalog. */
    noindex: hasFacet,
  };
}
