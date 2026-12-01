import { prisma } from '@/lib/prisma';

export interface MovieWriteInput {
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
  reportFrequency?: string;
  producerIds?: number[];
  companyIds?: number[];
}

export async function createMovieRecord(data: MovieWriteInput) {
  try {
    if (!data.title || !data.duration || !data.genre || !data.releaseDate) {
      return {
        success: false as const,
        error: 'Բոլոր պարտադիր դաշտերը պետք է լրացված լինեն',
      };
    }

    const slug =
      data.slug ||
      data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const existingMovie = await prisma.movie.findFirst({
      where: { slug },
      select: { id: true, title: true, slug: true },
    });

    if (existingMovie) {
      return {
        success: false as const,
        error: 'Այս slug-ով ֆիլմ արդեն գոյություն ունի',
        existingMovie,
      };
    }

    const producerIds = (data.producerIds ?? []).filter((id) => id > 0);
    const companyIds = (data.companyIds ?? []).filter((id) => id > 0);
    const movie = await prisma.movie.create({
      data: {
        title: data.title,
        slug,
        image: data.image || null,
        duration: data.duration,
        rating: data.rating ?? 0,
        ageRating: data.ageRating || null,
        genre: data.genre,
        releaseDate: new Date(data.releaseDate),
        description: data.description || null,
        trailerUrl: data.trailerUrl || null,
        contractUrl: data.contractUrl || null,
        contractName: data.contractName || null,
        isActive: data.isActive !== undefined ? data.isActive : true,
        reportFrequency: data.reportFrequency || 'weekly',
        ...(producerIds.length > 0 && {
          producers: { connect: producerIds.map((id) => ({ id })) },
        }),
        ...(companyIds.length > 0 && {
          companies: { connect: companyIds.map((id) => ({ id })) },
        }),
      },
      include: {
        producers: { select: { id: true, name: true, phone: true } },
        companies: { select: { id: true, name: true, tin: true } },
      },
    });

    return {
      success: true as const,
      movie,
      message: 'Ֆիլմը հաջողությամբ ավելացվեց',
    };
  } catch (error) {
    console.error('[Create Movie] Error:', error);
    return {
      success: false as const,
      error: 'Ֆիլմ ավելացնելիս սխալ է տեղի ունեցել',
    };
  }
}
