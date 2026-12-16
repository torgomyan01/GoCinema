import MainTemplate from '@/components/layout/main-template/main-template';
import MoviesList from '@/components/movies/movies-list';
import { moviesPageUrls } from '@/components/movies/movies-pagination';
import { Metadata } from 'next';
import { headers } from 'next/headers';
import { unstable_noStore } from 'next/cache';
import {
  getMovieFilterOptions,
  getPublicMoviesPage,
} from '@/app/actions/movies';
import { getUpcomingScreeningMovies } from '@/app/actions/screenings';
import {
  MOVIES_PAGE_SIZE,
  hasMoviesFacetFilters,
  parseMoviesSearchParams,
} from '@/lib/movies-query';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type SearchParams = Record<string, string | string[] | undefined>;

async function resolveOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  const proto = h.get('x-forwarded-proto') || 'https';
  return `${proto}://${host}`;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const parsed = parseMoviesSearchParams(sp);
  const { page, ...filters } = parsed;
  const faceted = hasMoviesFacetFilters(filters);

  const title =
    !faceted && page > 1
      ? `Ֆիլմեր — էջ ${page} | GoCinema`
      : 'Ֆիլմեր - GoCinema';

  const description =
    !faceted && page > 1
      ? `GoCinema ֆիլմերի կատալոգ — էջ ${page}։ Տրեյլերներ և տոմսերի ամրագրում։`
      : 'Դիտեք բոլոր ֆիլմերը, տրեյլերները և ամրագրեք տոմսեր';

  const origin = await resolveOrigin();
  // totalPages unknown here — canonical is self-referencing for this page URL
  const urls = moviesPageUrls(filters, page, Math.max(page, 1), origin);

  return {
    title,
    description,
    alternates: {
      canonical: urls.canonical,
    },
    robots: faceted
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  unstable_noStore();

  const sp = await searchParams;
  const parsed = parseMoviesSearchParams(sp);
  const { page, ...filters } = parsed;

  const [showingResult, filterMeta] = await Promise.all([
    getUpcomingScreeningMovies(80),
    getMovieFilterOptions(),
  ]);

  const showingMovies =
    showingResult.success && showingResult.movies
      ? showingResult.movies
      : [];

  const showingIds = showingMovies.map((m) => m.id);

  const catalogResult = await getPublicMoviesPage({
    page,
    pageSize: MOVIES_PAGE_SIZE,
    filters,
    excludeIds: showingIds,
  });

  const origin = await resolveOrigin();
  const seo = moviesPageUrls(
    filters,
    catalogResult.page,
    catalogResult.totalPages,
    origin
  );

  return (
    <MainTemplate>
      {/* Crawlable pagination hints in document head */}
      {!seo.noindex && seo.prev ? (
        <link rel="prev" href={seo.prev} />
      ) : null}
      {!seo.noindex && seo.next ? (
        <link rel="next" href={seo.next} />
      ) : null}

      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white pt-24 pb-20">
        <div className="container mx-auto px-4">
          <div className="mb-12 text-center">
            <h1 className="mb-4 text-5xl font-bold text-gray-900 md:text-6xl">
              Բոլոր ֆիլմերը
              {catalogResult.page > 1 && !hasMoviesFacetFilters(filters) ? (
                <span className="block mt-2 text-2xl font-semibold text-gray-500 md:text-3xl">
                  Էջ {catalogResult.page}
                </span>
              ) : null}
            </h1>
            <p className="mx-auto max-w-2xl text-xl text-gray-600">
              Կինոթատրոնում ցուցադրվող ֆիլմեր և մյուս ֆիլմերի կատալոգ
            </p>
          </div>

          <MoviesList
            showingMovies={showingMovies}
            catalogMovies={catalogResult.movies}
            catalogTotal={catalogResult.total}
            page={catalogResult.page}
            pageSize={catalogResult.pageSize}
            totalPages={catalogResult.totalPages}
            initialFilters={filters}
            filterOptions={{
              genres: filterMeta.genres,
              ageRatings: filterMeta.ageRatings,
              years: filterMeta.years,
            }}
          />
        </div>
      </div>
    </MainTemplate>
  );
}
