import MainTemplate from '@/components/layout/main-template/main-template';
import MoviesList from '@/components/movies/movies-list';
import { Metadata } from 'next';
import { unstable_noStore } from 'next/cache';
import { getMovies } from '@/app/actions/movies';
import { getUpcomingScreeningMovies } from '@/app/actions/screenings';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Ֆիլմեր - GoCinema',
  description: 'Դիտեք բոլոր ֆիլմերը, տրեյլերները և ամրագրեք տոմսեր',
};

export default async function MoviesPage() {
  unstable_noStore();

  const [moviesResult, showingResult] = await Promise.all([
    getMovies(),
    getUpcomingScreeningMovies(500),
  ]);

  const movies =
    moviesResult.success && moviesResult.movies
      ? moviesResult.movies.filter((movie: { isActive?: boolean }) => movie.isActive !== false)
      : [];

  const showingMovieIds =
    showingResult.success && showingResult.movies
      ? showingResult.movies.map((m) => m.id)
      : [];

  return (
    <MainTemplate>
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white pt-24 pb-20">
        <div className="container mx-auto px-4">
          <div className="mb-12 text-center">
            <h1 className="mb-4 text-5xl font-bold text-gray-900 md:text-6xl">
              Բոլոր ֆիլմերը
            </h1>
            <p className="mx-auto max-w-2xl text-xl text-gray-600">
              Կինոթատրոնում ցուցադրվող ֆիլմեր և մյուս ֆիլմերի կատալոգ
            </p>
          </div>

          <MoviesList
            movies={movies as any}
            showingMovieIds={showingMovieIds}
          />
        </div>
      </div>
    </MainTemplate>
  );
}
