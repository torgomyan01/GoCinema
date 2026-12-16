'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { occupiedTicketWhere } from '@/lib/reservation';
import { requireAdmin } from '@/lib/require-auth';
import { createMovieRecord } from '@/lib/movie-write';
import {
  MOVIES_PAGE_SIZE,
  buildMoviesWhere,
  moviesOrderBy,
  type PublicMovieCard,
} from '@/lib/movies-query';
import type {
  DurationBucket,
  MovieSort,
  MoviesFilters,
} from '@/components/movies/movies-filter';

export interface CreateMovieData {
  title: string;
  slug?: string;
  image?: string | null;
  duration: number;
  rating?: number;
  ageRating?: string | null;
  genre: string;
  releaseDate: Date | string;
  description?: string | null;
  trailerUrl?: string | null;
  contractUrl?: string | null;
  contractName?: string | null;
  isActive?: boolean;
  /** daily | every_3_days | weekly | monthly */
  reportFrequency?: string;
  producerIds?: number[];
  companyIds?: number[];
}

export interface UpdateMovieData extends Partial<CreateMovieData> {
  id: number;
}

export async function getMovies() {
  try {
    const movies = await prisma.movie.findMany({
      orderBy: {
        releaseDate: 'desc',
      },
      include: {
        producers: {
          select: { id: true, name: true, phone: true },
        },
        companies: {
          select: { id: true, name: true, tin: true },
        },
      },
    });
    return { success: true, movies };
  } catch (error: any) {
    console.error('[Get Movies] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմերը բեռնելիս սխալ է տեղի ունեցել',
      movies: [],
    };
  }
}

/** Public catalog page — lean fields, server filters + pagination. */
export async function getPublicMoviesPage(input: {
  page?: number;
  pageSize?: number;
  filters?: Pick<
    MoviesFilters,
    'search' | 'genres' | 'ageRatings' | 'durations' | 'years' | 'sort'
  >;
  excludeIds?: number[];
}): Promise<{
  success: boolean;
  error?: string;
  movies: PublicMovieCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  try {
    const pageSize = Math.min(
      48,
      Math.max(1, input.pageSize ?? MOVIES_PAGE_SIZE)
    );
    const page = Math.max(1, input.page ?? 1);
    const filters = input.filters ?? {
      search: '',
      genres: [] as string[],
      ageRatings: [] as string[],
      durations: [] as DurationBucket[],
      years: [] as number[],
      sort: 'default' as MovieSort,
    };
    const where = buildMoviesWhere(filters, input.excludeIds ?? []);
    const orderBy = moviesOrderBy(filters.sort ?? 'default');

    const total = await prisma.movie.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
    const safePage = Math.min(page, totalPages);

    const movies = await prisma.movie.findMany({
      where,
      select: {
        id: true,
        title: true,
        slug: true,
        image: true,
        duration: true,
        genre: true,
        ageRating: true,
        rating: true,
        releaseDate: true,
      },
      orderBy,
      skip: (safePage - 1) * pageSize,
      take: pageSize,
    });

    return {
      success: true,
      movies,
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
  } catch (error: unknown) {
    console.error('[Get Public Movies Page] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմերը բեռնելիս սխալ է տեղի ունեցել',
      movies: [],
      total: 0,
      page: 1,
      pageSize: MOVIES_PAGE_SIZE,
      totalPages: 1,
    };
  }
}

/** Lightweight facet options for the movies filter UI (no full movie payloads). */
export async function getMovieFilterOptions(): Promise<{
  success: boolean;
  genres: string[];
  ageRatings: string[];
  years: number[];
}> {
  try {
    const rows = await prisma.movie.findMany({
      where: { isActive: true },
      select: { genre: true, ageRating: true, releaseDate: true },
    });

    const genres = new Set<string>();
    const ages = new Set<string>();
    const years = new Set<number>();

    for (const row of rows) {
      if (row.genre) {
        row.genre
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean)
          .forEach((g) => genres.add(g));
      }
      if (row.ageRating) ages.add(row.ageRating);
      const y = row.releaseDate?.getFullYear?.() ?? 0;
      if (y > 1900 && y < 2100) years.add(y);
    }

    const ageNumber = (a: string) => {
      const n = parseInt(a, 10);
      return Number.isFinite(n) ? n : 999;
    };

    return {
      success: true,
      genres: Array.from(genres).sort((a, b) => a.localeCompare(b, 'hy')),
      ageRatings: Array.from(ages).sort((a, b) => ageNumber(a) - ageNumber(b)),
      years: Array.from(years).sort((a, b) => b - a),
    };
  } catch (error: unknown) {
    console.error('[Get Movie Filter Options] Error:', error);
    return { success: false, genres: [], ageRatings: [], years: [] };
  }
}

/** Գործընկեր ընկերություններ՝ ֆիլմին կցելու համար */
export async function getMovieCompanies() {
  try {
    const companies = await prisma.company.findMany({
      select: { id: true, name: true, tin: true, isActive: true },
      orderBy: { name: 'asc' },
    });
    return { success: true, companies };
  } catch (error: any) {
    console.error('[Get Movie Companies] Error:', error);
    return {
      success: false,
      error: 'Ընկերությունները բեռնելիս սխալ է տեղի ունեցել',
      companies: [],
    };
  }
}
export async function getProducerUsers() {
  try {
    if (!(await requireAdmin())) {
      return {
      success: false,
      error: 'Մուտքն արգելված է',
    };
    }

    const users = await prisma.user.findMany({
      where: { role: { contains: 'producer' } },
      select: { id: true, name: true, phone: true, email: true },
      orderBy: { name: 'asc' },
    });
    return { success: true, users };
  } catch (error: any) {
    console.error('[Get Producer Users] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմարտադրողներին բեռնելիս սխալ է տեղի ունեցել',
      users: [],
    };
  }
}

export async function getMovieById(id: number) {
  try {
    const movie = await prisma.movie.findUnique({
      where: { id },
      include: {
        screenings: {
          where: {
            startTime: {
              gte: new Date(), // Only upcoming screenings
            },
          },
          include: {
            hall: {
              select: {
                id: true,
                name: true,
                capacity: true,
              },
            },
            tickets: {
              where: occupiedTicketWhere(),
              select: {
                id: true,
                status: true,
                holdUntil: true,
              },
            },
          },
          orderBy: {
            startTime: 'asc',
          },
        },
      },
    });
    if (!movie) {
      return {
        success: false,
        error: 'Ֆիլմը չի գտնվել',
      };
    }
    return { success: true, movie };
  } catch (error: any) {
    console.error('[Get Movie] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմը բեռնելիս սխալ է տեղի ունեցել',
    };
  }
}

export async function getMovieBySlug(slug: string) {
  try {
    const movie = await prisma.movie.findUnique({
      where: { slug },
      include: {
        screenings: {
          where: {
            startTime: {
              gte: new Date(), // Only upcoming screenings
            },
          },
          include: {
            hall: {
              select: {
                id: true,
                name: true,
                capacity: true,
              },
            },
            tickets: {
              where: occupiedTicketWhere(),
              select: {
                id: true,
                status: true,
                holdUntil: true,
              },
            },
          },
          orderBy: {
            startTime: 'asc',
          },
        },
      },
    });
    if (!movie) {
      return {
        success: false,
        error: 'Ֆիլմը չի գտնվել',
      };
    }
    return { success: true, movie };
  } catch (error: any) {
    console.error('[Get Movie By Slug] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմը բեռնելիս սխալ է տեղի ունեցել',
    };
  }
}

export async function createMovie(
  data: CreateMovieData
): Promise<Awaited<ReturnType<typeof createMovieRecord>>> {
  if (!(await requireAdmin())) {
    return {
      success: false,
      error: 'Մուտքն արգելված է',
    };
  }

  const result = await createMovieRecord(data);
  if (result.success) {
    revalidatePath('/admin/movies');
    revalidatePath('/movies');
  }
  return result;
}

export async function updateMovie(data: UpdateMovieData) {
  try {
    if (!(await requireAdmin())) {
      return {
      success: false,
      error: 'Մուտքն արգելված է',
    };
    }

    const { id, producerIds, companyIds, ...updateData } = data;

    // Validation
    if (!id) {
      return {
        success: false,
        error: 'Ֆիլմի ID-ն պարտադիր է',
      };
    }

    // Generate slug if title is being updated
    if (updateData.title && !updateData.slug) {
      updateData.slug = updateData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }

    // Check if slug already exists (excluding current movie)
    if (updateData.slug) {
      const existingMovie = await prisma.movie.findFirst({
        where: {
          slug: updateData.slug,
          NOT: { id },
        },
      });

      if (existingMovie) {
        return {
          success: false,
          error: 'Այս slug-ով ֆիլմ արդեն գոյություն ունի',
        };
      }
    }

    const movie = await prisma.movie.update({
      where: { id },
      data: {
        ...updateData,
        releaseDate: updateData.releaseDate
          ? new Date(updateData.releaseDate)
          : undefined,
        // producerIds=undefined → կապը չենք փոխում; [] → ջնջում ենք բոլորը
        ...(producerIds !== undefined && {
          producers: {
            set: producerIds
              .filter((pid) => pid > 0)
              .map((pid) => ({ id: pid })),
          },
        }),
        ...(companyIds !== undefined && {
          companies: {
            set: companyIds
              .filter((cid) => cid > 0)
              .map((cid) => ({ id: cid })),
          },
        }),
      },
      include: {
        producers: { select: { id: true, name: true, phone: true } },
        companies: { select: { id: true, name: true, tin: true } },
      },
    });

    revalidatePath('/admin/movies');
    revalidatePath('/movies');

    return {
      success: true,
      movie,
      message: 'Ֆիլմը հաջողությամբ թարմացվեց',
    };
  } catch (error: any) {
    console.error('[Update Movie] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմ թարմացնելիս սխալ է տեղի ունեցել',
    };
  }
}

export async function archiveMovie(id: number) {
  try {
    if (!(await requireAdmin())) {
      return {
      success: false,
      error: 'Մուտքն արգելված է',
    };
    }

    const movie = await prisma.movie.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });

    if (!movie) {
      return { success: false, error: 'Ֆիլմը չի գտնվել' };
    }

    if (movie.isActive === false) {
      return { success: true, message: 'Ֆիլմն արդեն արխիվացված է' };
    }

    await prisma.movie.update({
      where: { id },
      data: { isActive: false },
    });

    revalidatePath('/admin/movies');
    revalidatePath('/movies');
    revalidatePath('/schedule');
    revalidatePath('/admin/payments');

    return {
      success: true,
      message: 'Ֆիլմը արխիվացվեց — այլևս չի երևա կայքում',
    };
  } catch (error: any) {
    console.error('[Archive Movie] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմ արխիվացնելիս սխալ է տեղի ունեցել',
    };
  }
}

export async function restoreMovie(id: number) {
  try {
    if (!(await requireAdmin())) {
      return {
      success: false,
      error: 'Մուտքն արգելված է',
    };
    }

    const movie = await prisma.movie.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });

    if (!movie) {
      return { success: false, error: 'Ֆիլմը չի գտնվել' };
    }

    await prisma.movie.update({
      where: { id },
      data: { isActive: true },
    });

    revalidatePath('/admin/movies');
    revalidatePath('/movies');
    revalidatePath('/schedule');

    return {
      success: true,
      message: 'Ֆիլմը վերականգնվեց — կրկին երևում է կայքում',
    };
  } catch (error: any) {
    console.error('[Restore Movie] Error:', error);
    return {
      success: false,
      error: 'Ֆիլմ վերականգնելիս սխալ է տեղի ունեցել',
    };
  }
}

/** @deprecated Օգտագործեք archiveMovie — ֆիլմերը չեն ջնջվում, միայն արխիվացվում */
export async function deleteMovie(id: number) {
  if (!(await requireAdmin())) {
    return {
      success: false,
      error: 'Մուտքն արգելված է',
    };
  }

  return archiveMovie(id);
}
