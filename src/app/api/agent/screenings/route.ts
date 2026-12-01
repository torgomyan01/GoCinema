import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { authorizeContentAgent } from '@/lib/agent-api-auth';
import { parseAgentScreeningTimes } from '@/lib/agent-screening-time';
import { createScreeningRecord } from '@/lib/screening-write';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type SlotInput = Record<string, unknown>;

function parseMovieId(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function parsePrice(
  value: unknown,
  fallback: number
): number | { error: string } {
  if (value == null || value === '') return fallback;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) {
    return { error: 'basePrice-ը պետք է լինի 0 կամ դրական թիվ' };
  }
  return n;
}

function publicScreening(screening: {
  id: number;
  movieId: number;
  startTime: Date;
  endTime: Date;
  basePrice: number;
  movie: { id: number; title: string; duration: number };
}) {
  return {
    id: screening.id,
    movieId: screening.movieId,
    startTime: screening.startTime,
    endTime: screening.endTime,
    basePrice: screening.basePrice,
    movie: {
      id: screening.movie.id,
      title: screening.movie.title,
      duration: screening.movie.duration,
    },
  };
}

/**
 * POST /api/agent/screenings
 * Authorization: Bearer <CONTENT_AGENT_API_KEY>
 *
 * Մեկ ցուցադրություն՝ { movieId, date, startTime, endTime?, basePrice? }
 * Մի քանիսը՝ { movieId, basePrice?, screenings: [{ date, startTime, endTime?, basePrice? }] }
 * Ժամը Երևանի է (UTC+4), եթե timezone գրված չէ։
 * endTime չլինելու դեպքում ավարտը հաշվվում է ֆիլմի տևողությամբ։
 */
export async function POST(request: NextRequest) {
  const denied = await authorizeContentAgent(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Մարմինը պետք է լինի JSON' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, error: 'JSON-ը պետք է լինի օբյեկտ' },
      { status: 400 }
    );
  }

  const obj = body as Record<string, unknown>;
  const movieId = parseMovieId(obj.movieId ?? obj.movie_id);
  if (!movieId) {
    return NextResponse.json(
      { success: false, error: 'movieId-ն պարտադիր է (ֆիլմ ավելացնելու պատասխանի id)' },
      { status: 400 }
    );
  }

  const movie = await prisma.movie.findUnique({
    where: { id: movieId },
    select: { id: true, title: true, duration: true },
  });
  if (!movie) {
    return NextResponse.json(
      { success: false, error: 'Ֆիլմը չի գտնվել' },
      { status: 404 }
    );
  }

  const defaultPrice = parsePrice(obj.basePrice ?? obj.base_price, 2000);
  if (typeof defaultPrice !== 'number') {
    return NextResponse.json(
      { success: false, error: defaultPrice.error },
      { status: 400 }
    );
  }

  let slots: SlotInput[];
  if (obj.screenings !== undefined) {
    if (!Array.isArray(obj.screenings) || obj.screenings.length === 0) {
      return NextResponse.json(
        { success: false, error: 'screenings-ը պետք է լինի ոչ դատարկ զանգված' },
        { status: 400 }
      );
    }
    if (
      obj.screenings.some(
        (item) => !item || typeof item !== 'object' || Array.isArray(item)
      )
    ) {
      return NextResponse.json(
        { success: false, error: 'screenings-ի յուրաքանչյուր տարր պետք է լինի օբյեկտ' },
        { status: 400 }
      );
    }
    slots = obj.screenings as SlotInput[];
  } else {
    slots = [obj];
  }

  const created: ReturnType<typeof publicScreening>[] = [];

  for (let index = 0; index < slots.length; index++) {
    const slot = slots[index];
    const price = parsePrice(slot.basePrice ?? slot.base_price, defaultPrice);
    if (typeof price !== 'number') {
      return NextResponse.json(
        {
          success: false,
          error: price.error,
          failedIndex: index,
          screenings: created,
        },
        { status: created.length > 0 ? 409 : 400 }
      );
    }

    const times = parseAgentScreeningTimes({
      date: slot.date,
      startTime: slot.startTime ?? slot.start_time,
      endTime: slot.endTime ?? slot.end_time,
      durationMinutes: movie.duration,
    });
    if ('error' in times) {
      return NextResponse.json(
        {
          success: false,
          error: times.error,
          failedIndex: index,
          screenings: created,
        },
        { status: created.length > 0 ? 409 : 400 }
      );
    }

    const result = await createScreeningRecord({
      movieId: movie.id,
      startTime: times.start,
      endTime: times.end,
      basePrice: price,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          failedIndex: index,
          screenings: created,
        },
        { status: 409 }
      );
    }

    created.push(publicScreening(result.screening));
  }

  revalidatePath('/admin/screenings');
  revalidatePath('/schedule');
  revalidatePath(`/movies/${movie.id}`);

  return NextResponse.json(
    {
      success: true,
      message:
        created.length === 1
          ? 'Ցուցադրությունը հաջողությամբ ավելացվեց'
          : `${created.length} ցուցադրություն հաջողությամբ ավելացվեց`,
      screenings: created,
    },
    { status: 201 }
  );
}
