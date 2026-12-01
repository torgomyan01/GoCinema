import { AGE_RATINGS } from '@/lib/age-rating';
import { PRODUCER_REPORT_FREQUENCIES } from '@/lib/producer-report-frequency';

export type AgentMovieInput = {
  title: string;
  slug: string;
  duration: number;
  ageRating: string | null;
  genre: string;
  releaseDate: string;
  trailerUrl: string | null;
  description: string | null;
  reportFrequency: string;
  imageField: string | null;
};

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function slugify(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Ֆիլմի JSON-ը (movie-example.json) + կամընտիր image։
 * Պայմանագիր, ընկերություն և արտադրող չեն կարդացվում։
 */
export function parseAgentMovieFields(
  raw: Record<string, unknown>
): { data: AgentMovieInput } | { error: string } {
  const title = asString(raw.title);
  if (!title) return { error: 'title-ը պարտադիր է' };
  if (title.length > 255) return { error: 'title-ը չափազանց երկար է' };

  const durationRaw = raw.duration;
  const duration =
    typeof durationRaw === 'number'
      ? durationRaw
      : Number(asString(durationRaw));
  if (!Number.isFinite(duration) || duration <= 0) {
    return { error: 'duration-ը պետք է լինի դրական րոպե (օրինակ 120)' };
  }

  const genre = asString(raw.genre);
  if (!genre) return { error: 'genre-ը պարտադիր է' };
  if (genre.length > 100) return { error: 'genre-ը չափազանց երկար է' };

  const releaseRaw = asString(raw.releaseDate ?? raw.release_date);
  const releaseMatch = releaseRaw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (!releaseMatch) {
    return { error: 'releaseDate-ը պետք է լինի YYYY-MM-DD' };
  }
  const releaseDate = releaseMatch[1];
  const releaseCheck = new Date(`${releaseDate}T00:00:00+04:00`);
  if (Number.isNaN(releaseCheck.getTime())) {
    return { error: 'releaseDate-ը սխալ է' };
  }

  const slugSource = asString(raw.slug) || title;
  const slug = slugify(slugSource);
  if (!slug) {
    return {
      error: 'slug-ը պարտադիր է լատինատառ (օրինակ orinak-film)',
    };
  }
  if (slug.length > 255) return { error: 'slug-ը չափազանց երկար է' };

  let ageRating: string | null = null;
  const ageRaw = asString(raw.ageRating ?? raw.age_rating);
  if (ageRaw) {
    const normalized = (AGE_RATINGS as readonly string[]).includes(ageRaw)
      ? ageRaw
      : /^\d+$/.test(ageRaw) &&
          (AGE_RATINGS as readonly string[]).includes(`${ageRaw}+`)
        ? `${ageRaw}+`
        : '';
    if (!normalized) {
      return {
        error: `ageRating-ը պետք է լինի՝ ${AGE_RATINGS.join(', ')}`,
      };
    }
    ageRating = normalized;
  }

  const trailerUrl = asString(raw.trailerUrl ?? raw.trailer_url ?? raw.trailer);
  if (trailerUrl.length > 500) return { error: 'trailerUrl-ը չափազանց երկար է' };

  const description = asString(raw.description);

  let reportFrequency = 'weekly';
  const freqRaw = asString(raw.reportFrequency ?? raw.report_frequency);
  if (freqRaw) {
    if (!(PRODUCER_REPORT_FREQUENCIES as readonly string[]).includes(freqRaw)) {
      return {
        error: `reportFrequency-ն պետք է լինի՝ ${PRODUCER_REPORT_FREQUENCIES.join(', ')}`,
      };
    }
    reportFrequency = freqRaw;
  }

  const imageField = asString(raw.image ?? raw.imageUrl ?? raw.image_url);

  return {
    data: {
      title,
      slug,
      duration: Math.round(duration),
      ageRating,
      genre,
      releaseDate,
      trailerUrl: trailerUrl || null,
      description: description || null,
      reportFrequency,
      imageField: imageField || null,
    },
  };
}
