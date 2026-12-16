'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import MovieCard from './movie-card';
import MoviesFilter, {
  EMPTY_MOVIES_FILTERS,
  applyMoviesFilters,
  countActiveMovieFilters,
  type MovieFilterOptions,
  type MoviesFilters,
} from './movies-filter';
import MoviesPagination from './movies-pagination';
import { moviesFiltersToSearchParams } from '@/lib/movies-query';

interface Movie {
  id: number;
  title: string;
  slug?: string | null;
  image?: string | null;
  duration: number;
  genre?: string | null;
  ageRating?: string | null;
  rating?: number | null;
  releaseDate: Date | string;
}

interface MoviesListProps {
  showingMovies: Movie[];
  catalogMovies: Movie[];
  catalogTotal: number;
  page: number;
  pageSize: number;
  totalPages: number;
  initialFilters: MoviesFilters;
  filterOptions: MovieFilterOptions;
}

export default function MoviesList({
  showingMovies,
  catalogMovies,
  catalogTotal,
  page,
  pageSize,
  totalPages,
  initialFilters,
  filterOptions,
}: MoviesListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [filters, setFilters] = useState<MoviesFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState(initialFilters.search);

  useEffect(() => {
    setFilters(initialFilters);
    setSearchInput(initialFilters.search);
  }, [initialFilters]);

  const pushFilters = useCallback(
    (next: MoviesFilters, nextPage = 1) => {
      const params = moviesFiltersToSearchParams(next, nextPage);
      const qs = params.toString();
      startTransition(() => {
        router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: true });
      });
    },
    [pathname, router]
  );

  // Debounce search → URL (typing only)
  useEffect(() => {
    if (searchInput === filters.search) return;
    const t = window.setTimeout(() => {
      const next = { ...filters, search: searchInput };
      setFilters(next);
      pushFilters(next, 1);
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run on typed search
  }, [searchInput]);

  const onFilterChange = (next: MoviesFilters) => {
    const nonSearchSame =
      next.genres.join('\0') === filters.genres.join('\0') &&
      next.ageRatings.join('\0') === filters.ageRatings.join('\0') &&
      next.durations.join('\0') === filters.durations.join('\0') &&
      next.years.join('\0') === filters.years.join('\0') &&
      next.sort === filters.sort;

    setSearchInput(next.search);

    // Modal / chips / clear — apply immediately. Typing search is debounced above.
    if (!nonSearchSame || next.search === filters.search) {
      setFilters(next);
      pushFilters(next, 1);
    }
  };

  const showing = useMemo(
    () => applyMoviesFilters(showingMovies, filters),
    [showingMovies, filters]
  );

  const hasFilters =
    countActiveMovieFilters(filters) > 0 || filters.search.trim() !== '';

  const resultCount = showing.length + catalogTotal;

  const empty = showing.length === 0 && catalogMovies.length === 0;

  return (
    <div className={isPending ? 'opacity-70 transition-opacity' : undefined}>
      <MoviesFilter
        filterOptions={filterOptions}
        filters={{ ...filters, search: searchInput }}
        onChange={onFilterChange}
        resultCount={resultCount}
      />

      {empty ? (
        <div className="py-20 text-center">
          <p className="mb-4 text-xl text-gray-600">Ֆիլմեր չեն գտնվել</p>
          <p className="text-gray-500">Փորձեք փոխել որոնման պարամետրերը</p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setFilters(EMPTY_MOVIES_FILTERS);
                pushFilters(EMPTY_MOVIES_FILTERS, 1);
              }}
              className="mt-4 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-2 text-sm font-semibold text-white shadow-md hover:from-purple-700 hover:to-pink-700"
            >
              Մաքրել ֆիլտրերը
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-12">
          {showing.length > 0 && page === 1 && (
            <section>
              <div className="mb-5">
                <div className="mb-1 inline-flex items-center gap-2">
                  <span className="h-px w-6 bg-red-500" />
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">
                    Now showing
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                  Ցուցադրվում է կինոթատրոնում
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Ֆիլմեր, որոնք ունեն առաջիկա սեանս և կարող եք ամրագրել տոմս
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-6 lg:grid-cols-3 xl:grid-cols-4">
                {showing.map((movie, index) => (
                  <MovieCard key={movie.id} movie={movie} index={index} />
                ))}
              </div>
            </section>
          )}

          {(catalogMovies.length > 0 || catalogTotal > 0) && (
            <section>
              <div className="mb-5">
                <div className="mb-1 inline-flex items-center gap-2">
                  <span className="h-px w-6 bg-gray-400" />
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-gray-500">
                    Catalog
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                  Այլ ֆիլմեր
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Ֆիլմեր առանց առաջիկա ցուցադրության · տրեյլեր և մանրամասներ
                  {catalogTotal > pageSize ? (
                    <span className="text-gray-400">
                      {' '}
                      · էջ {page}/{totalPages}
                    </span>
                  ) : null}
                </p>
              </div>
              {catalogMovies.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-6 lg:grid-cols-3 xl:grid-cols-4">
                  {catalogMovies.map((movie, index) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      index={showing.length + index}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-gray-500">
                  Այս էջում ֆիլմեր չկան
                </p>
              )}
              <MoviesPagination
                page={page}
                totalPages={totalPages}
                filters={filters}
                basePath={pathname || '/movies'}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
