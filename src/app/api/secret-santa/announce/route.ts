import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  elevenLabsTextToSpeech,
  hasElevenLabsConfig,
  secretSantaVoiceId,
} from '@/lib/elevenlabs';
import { secretSantaEdgeTextToSpeech } from '@/lib/secret-santa-edge-tts';
import { buildSecretSantaAnnouncePhrase } from '@/lib/secret-santa-announce';
import {
  getAnnounceCache,
  setAnnounceCache,
} from '@/lib/secret-santa-announce-cache';
import {
  readStoredSecretSantaTts,
  writeStoredSecretSantaTts,
} from '@/lib/secret-santa-tts-store';

const inflight = new Map<string, Promise<Buffer>>();

async function synthesizeAnnounce(phrase: string, voice: string): Promise<Buffer> {
  if (hasElevenLabsConfig()) {
    try {
      const { bytes } = await elevenLabsTextToSpeech(phrase, { voiceId: voice });
      return bytes;
    } catch {
      // ElevenLabs-ը սերվերից կարող է արգելափակված կամ սպառված լինել
    }
  }
  const fallback = await secretSantaEdgeTextToSpeech(phrase);
  return fallback.bytes;
}

function synthesizeOnce(cacheKey: string, phrase: string, voice: string) {
  const pending = inflight.get(cacheKey);
  if (pending) return pending;
  const task = synthesizeAnnounce(phrase, voice).finally(() => {
    inflight.delete(cacheKey);
  });
  inflight.set(cacheKey, task);
  return task;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = {
  slideToken?: string;
  giverName?: string;
  receiverName?: string;
};

export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Սխալ հարցում' }, { status: 400 });
  }

  const slideToken = (body.slideToken || '').trim();
  const giverName = (body.giverName || '').trim();
  const receiverName = (body.receiverName || '').trim();

  if (!slideToken || !giverName || !receiverName) {
    return NextResponse.json({ error: 'Բացակայող դաշտեր' }, { status: 400 });
  }

  const event = await prisma.secretSantaEvent.findUnique({
    where: { slideToken },
    select: {
      pairs: {
        select: { giverName: true, receiverName: true },
      },
    },
  });

  if (!event) {
    return NextResponse.json({ error: 'Չի գտնվել' }, { status: 404 });
  }

  const allowed = event.pairs.some(
    (p) =>
      p.giverName.trim() === giverName &&
      p.receiverName.trim() === receiverName
  );
  if (!allowed) {
    return NextResponse.json({ error: 'Զույգը չի համընկնում' }, { status: 403 });
  }

  const phrase = buildSecretSantaAnnouncePhrase(giverName, receiverName);
  if (!phrase) {
    return NextResponse.json({ error: 'Դատարկ տեքստ' }, { status: 400 });
  }

  const voice = secretSantaVoiceId();
  const cacheKey = `${slideToken}::${voice}::${phrase}`;
  const stored = await readStoredSecretSantaTts(voice, phrase);
  if (stored) {
    setAnnounceCache(cacheKey, 'audio/mpeg', stored);
    return new NextResponse(new Uint8Array(stored), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'private, max-age=3600',
        'X-Announce-Cache': 'disk',
      },
    });
  }

  const cached = getAnnounceCache(cacheKey);
  if (cached) {
    await writeStoredSecretSantaTts(voice, phrase, cached.bytes);
    return new NextResponse(new Uint8Array(cached.bytes), {
      status: 200,
      headers: {
        'Content-Type': cached.mime,
        'Cache-Control': 'private, max-age=3600',
        'X-Announce-Cache': 'hit',
      },
    });
  }

  try {
    const bytes = await synthesizeOnce(cacheKey, phrase, voice);
    setAnnounceCache(cacheKey, 'audio/mpeg', bytes);
    await writeStoredSecretSantaTts(voice, phrase, bytes);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'private, max-age=3600',
        'X-Announce-Cache': 'miss',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS սխալ';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
