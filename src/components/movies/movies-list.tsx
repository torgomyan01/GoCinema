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
  genres?: string[];
}

export default function MoviesList({ movies }: MoviesListProps) {
  const [filters, setFilters] = useState<MoviesFilters>(EMPTY_MOVIES_FILTERS);

  const filteredMovies = useMemo(
    () => applyMoviesFilters(movies, filters),
    [movies, filters]
  );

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

      {/* Movies Grid */}
      {filteredMovies.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 md:gap-6">
          {filteredMovies.map((movie, index) => (
            <MovieCard key={movie.id} movie={movie} index={index} />
          ))}
        </div>
      ) : (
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
      )}
    </>
  );
}
