import type { Prisma } from '@prisma/client';
import type {
  DurationBucket,
  MovieSort,
  MoviesFilters,
} from '@/components/movies/movies-filter';

export const MOVIES_PAGE_SIZE = 24;

export type PublicMovieCard = {
  id: number;
  title: string;
  slug: string | null;
  image: string | null;
  duration: number;
  genre: string | null;
  ageRating: string | null;
  rating: number;
  releaseDate: Date;
};

export function parseMoviesSearchParams(
  sp: Record<string, string | string[] | undefined>
): MoviesFilters & { page: number } {
  const one = (key: string) => {
    const v = sp[key];
    return Array.isArray(v) ? v[0] ?? '' : v ?? '';
  };
  const list = (key: string) =>
    one(key)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const sortRaw = one('sort');
  const sort: MovieSort = (
    ['default', 'oldest', 'az', 'short', 'long', 'rating'] as MovieSort[]
  ).includes(sortRaw as MovieSort)
    ? (sortRaw as MovieSort)
    : 'default';

  const durations = list('duration').filter((d): d is DurationBucket =>
    ['short', 'medium', 'long'].includes(d)
  );

  const page = Math.max(1, Number.parseInt(one('page'), 10) || 1);

  return {
    page,
    search: one('q'),
    genres: list('genre'),
    ageRatings: list('age'),
    durations,
    years: list('year')
      .map((y) => Number.parseInt(y, 10))
      .filter((y) => Number.isFinite(y) && y > 1900 && y < 2100),
    sort,
  };
}

export function moviesFiltersToSearchParams(
  filters: MoviesFilters,
  page: number
): URLSearchParams {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (filters.search.trim()) params.set('q', filters.search.trim());
  if (filters.genres.length) params.set('genre', filters.genres.join(','));
  if (filters.ageRatings.length) params.set('age', filters.ageRatings.join(','));
  if (filters.durations.length)
    params.set('duration', filters.durations.join(','));
  if (filters.years.length) params.set('year', filters.years.join(','));
  if (filters.sort !== 'default') params.set('sort', filters.sort);
  return params;
}

export function hasMoviesFacetFilters(filters: MoviesFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.genres.length > 0 ||
    filters.ageRatings.length > 0 ||
    filters.durations.length > 0 ||
    filters.years.length > 0 ||
    filters.sort !== 'default'
  );
}

export function buildMoviesWhere(
  filters: Pick<
    MoviesFilters,
    'search' | 'genres' | 'ageRatings' | 'durations' | 'years'
  >,
  excludeIds: number[] = []
): Prisma.MovieWhereInput {
  const and: Prisma.MovieWhereInput[] = [{ isActive: true }];

  if (excludeIds.length > 0) {
    and.push({ id: { notIn: excludeIds } });
  }

  const q = filters.search.trim();
  if (q) {
    and.push({ title: { contains: q } });
  }

  if (filters.genres.length > 0) {
    and.push({
      OR: filters.genres.map((g) => ({ genre: { contains: g } })),
    });
  }

  if (filters.ageRatings.length > 0) {
    and.push({ ageRating: { in: filters.ageRatings } });
  }

  if (filters.durations.length > 0) {
    const durationOr: Prisma.MovieWhereInput[] = [];
    if (filters.durations.includes('short')) {
      durationOr.push({ duration: { lt: 90 } });
    }
    if (filters.durations.includes('medium')) {
      durationOr.push({ duration: { gte: 90, lte: 120 } });
    }
    if (filters.durations.includes('long')) {
      durationOr.push({ duration: { gt: 120 } });
    }
    if (durationOr.length) and.push({ OR: durationOr });
  }

  if (filters.years.length > 0) {
    and.push({
      OR: filters.years.map((year) => ({
        releaseDate: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      })),
    });
  }

  return { AND: and };
}

export function moviesOrderBy(
  sort: MovieSort
): Prisma.MovieOrderByWithRelationInput[] {
  switch (sort) {
    case 'oldest':
      return [{ releaseDate: 'asc' }];
    case 'az':
      return [{ title: 'asc' }];
    case 'short':
      return [{ duration: 'asc' }];
    case 'long':
      return [{ duration: 'desc' }];
    case 'rating':
      return [{ rating: 'desc' }, { releaseDate: 'desc' }];
    default:
      return [{ releaseDate: 'desc' }];
  }
}
