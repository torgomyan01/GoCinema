import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { authorizeContentAgent } from '@/lib/agent-api-auth';
import { prisma } from '@/lib/prisma';
import { formatDateKey } from '@/lib/format';
import { parseAgentMovieFields } from '@/lib/agent-movie-input';
import { createMovieRecord } from '@/lib/movie-write';
import { deleteUploadedFile } from '@/lib/delete-upload';
import {
  saveImageFile,
  saveImageFromAgentField,
} from '@/lib/save-image-upload';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/agent/movies?q=
 * Ֆիլմերի ցանկ՝ id, տևողություն և առաջիկա ցուցադրություններ։
 * q-ով կարելի է փնտրել անունով կամ slug-ով։
 */
export async function GET(request: NextRequest) {
  const denied = await authorizeContentAgent(request);
  if (denied) return denied;

  const q = (request.nextUrl.searchParams.get('q') || '').trim();

  try {
    const movies = await prisma.movie.findMany({
      where: q
        ? {
            OR: [
              { title: { contains: q } },
              { slug: { contains: q } },
            ],
          }
        : undefined,
      orderBy: [{ isActive: 'desc' }, { title: 'asc' }],
      select: {
        id: true,
        title: true,
        slug: true,
        duration: true,
        genre: true,
        ageRating: true,
        releaseDate: true,
        isActive: true,
        screenings: {
          where: { endTime: { gte: new Date() } },
          orderBy: { startTime: 'asc' },
          take: 40,
          select: {
            id: true,
            startTime: true,
            endTime: true,
            basePrice: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      movies: movies.map((movie) => ({
        id: movie.id,
        title: movie.title,
        slug: movie.slug,
        duration: movie.duration,
        genre: movie.genre,
        ageRating: movie.ageRating,
        releaseDate: formatDateKey(movie.releaseDate),
        isActive: movie.isActive,
        screenings: movie.screenings,
      })),
    });
  } catch (error) {
    console.error('[Agent Movies List] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Ֆիլմերը բեռնել չհաջողվեց' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/agent/movies
 * Authorization: Bearer <բանալի>
 *
 * JSON (movie-example.json) կամ multipart/form-data։
 * image՝ ֆայլ, data:image/...;base64,... կամ https հասցե։
 * Պայմանագիր / արտադրող / ընկերություն չեն պահվում։
 */
export async function POST(request: NextRequest) {
  const denied = await authorizeContentAgent(request);
  if (denied) return denied;

  const contentType = request.headers.get('content-type') || '';
  let fields: Record<string, unknown>;
  let imageFile: File | null = null;

  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      fields = {};
      for (const [key, value] of form.entries()) {
        if (typeof value === 'string') fields[key] = value;
      }
      const image = form.get('image');
      if (image instanceof File && image.size > 0) imageFile = image;
    } else {
      const json = await request.json();
      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        return NextResponse.json(
          { success: false, error: 'JSON-ը պետք է լինի օբյեկտ' },
          { status: 400 }
        );
      }
      fields = json as Record<string, unknown>;
    }
  } catch {
    return NextResponse.json(
      { success: false, error: 'Մարմինը պետք է լինի JSON կամ multipart/form-data' },
      { status: 400 }
    );
  }

  const parsed = parseAgentMovieFields(fields);
  if ('error' in parsed) {
    return NextResponse.json(
      { success: false, error: parsed.error },
      { status: 400 }
    );
  }

  let imageUrl: string | null = null;
  if (imageFile) {
    const saved = await saveImageFile(imageFile);
    if ('error' in saved) {
      return NextResponse.json(
        { success: false, error: saved.error },
        { status: 400 }
      );
    }
    imageUrl = saved.url;
  } else if (parsed.data.imageField) {
    const saved = await saveImageFromAgentField(parsed.data.imageField);
    if ('error' in saved) {
      return NextResponse.json(
        { success: false, error: saved.error },
        { status: 400 }
      );
    }
    imageUrl = saved.url;
  }

  const result = await createMovieRecord({
    title: parsed.data.title,
    slug: parsed.data.slug,
    image: imageUrl,
    duration: parsed.data.duration,
    ageRating: parsed.data.ageRating,
    genre: parsed.data.genre,
    releaseDate: parsed.data.releaseDate,
    description: parsed.data.description,
    trailerUrl: parsed.data.trailerUrl,
    reportFrequency: parsed.data.reportFrequency,
    isActive: true,
  });

  if (!result.success) {
    if (imageUrl) await deleteUploadedFile(imageUrl);
    const status = 'existingMovie' in result && result.existingMovie ? 409 : 400;
    return NextResponse.json(
      {
        success: false,
        error: result.error,
        ...('existingMovie' in result && result.existingMovie
          ? { existingMovie: result.existingMovie }
          : {}),
      },
      { status }
    );
  }

  revalidatePath('/admin/movies');
  revalidatePath('/movies');
  if (result.movie.slug) revalidatePath(`/movies/${result.movie.slug}`);
  revalidatePath(`/movies/${result.movie.id}`);

  return NextResponse.json(
    {
      success: true,
      message: result.message,
      movie: {
        id: result.movie.id,
        title: result.movie.title,
        slug: result.movie.slug,
        image: result.movie.image,
        duration: result.movie.duration,
        ageRating: result.movie.ageRating,
        genre: result.movie.genre,
        releaseDate: result.movie.releaseDate,
        trailerUrl: result.movie.trailerUrl,
        description: result.movie.description,
        reportFrequency: result.movie.reportFrequency,
        isActive: result.movie.isActive,
      },
    },
    { status: 201 }
  );
}
