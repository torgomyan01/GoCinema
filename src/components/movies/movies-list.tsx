'use client';

import { useState, useMemo } from 'react';
import MovieCard from './movie-card';
import MoviesFilter, {
  EMPTY_MOVIES_FILTERS,
  applyMoviesFilters,
  countActiveMovieFilters,
  type MoviesFilters,
} from './movies-filter';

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
  movies: Movie[];
  /** Առաջիկա ցուցադրություն ունեցող ֆիլմերի id-ներ */
  showingMovieIds?: number[];
  genres?: string[];
}

export default function MoviesList({
  movies,
  showingMovieIds = [],
}: MoviesListProps) {
  const [filters, setFilters] = useState<MoviesFilters>(EMPTY_MOVIES_FILTERS);

  const showingSet = useMemo(
    () => new Set(showingMovieIds),
    [showingMovieIds]
  );

  const filteredMovies = useMemo(
    () => applyMoviesFilters(movies, filters),
    [movies, filters]
  );

  const { showing, others } = useMemo(() => {
    const showingList: Movie[] = [];
    const otherList: Movie[] = [];
    for (const movie of filteredMovies) {
      if (showingSet.has(movie.id)) showingList.push(movie);
      else otherList.push(movie);
    }
    return { showing: showingList, others: otherList };
  }, [filteredMovies, showingSet]);

  const hasFilters =
    countActiveMovieFilters(filters) > 0 || filters.search.trim() !== '';

  return (
    <>
      <MoviesFilter
        movies={movies}
        filters={filters}
        onChange={setFilters}
        resultCount={filteredMovies.length}
      />

      {filteredMovies.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-xl text-gray-600 mb-4">Ֆիլմեր չեն գտնվել</p>
          <p className="text-gray-500">Փորձեք փոխել որոնման պարամետրերը</p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_MOVIES_FILTERS)}
              className="mt-4 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-2 text-sm font-semibold text-white shadow-md hover:from-purple-700 hover:to-pink-700"
            >
              Մաքրել ֆիլտրերը
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-12">
          {showing.length > 0 && (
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

          {others.length > 0 && (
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
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-6 lg:grid-cols-3 xl:grid-cols-4">
                {others.map((movie, index) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    index={showing.length + index}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
