import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { isLikelyMp3 } from '@/lib/mp3-audio';

/** Կին ձայն, որը խոսում է հայերեն, երբ ElevenLabs-ը հասանելի չէ */
const EDGE_VOICES = [
  'en-US-EmmaMultilingualNeural',
  'en-US-AvaMultilingualNeural',
] as const;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function collectMp3(stream: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      reject(new Error('Edge TTS timeout'));
    }, 20000);

    stream.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    stream.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    stream.on('end', () => {
      clearTimeout(timer);
      resolve(Buffer.concat(chunks));
    });
  });
}

async function synthesizeWithVoice(voice: string, text: string): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 10000,
    synthesisTimeoutMs: 20000,
  });
  try {
    await tts.setMetadata(
      voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      { voiceLocale: 'hy-AM' }
    );
    const { audioStream } = tts.toStream(escapeXml(text), { rate: 0.92 });
    const bytes = await collectMp3(audioStream);
    if (!isLikelyMp3(bytes) || bytes.length < 800) {
      throw new Error('Edge TTS-ը ձայն չվերադարձրեց');
    }
    return bytes;
  } finally {
    tts.close();
  }
}

/** Հայերեն անունների հայտարարություն՝ առանց ElevenLabs-ի */
export async function secretSantaEdgeTextToSpeech(
  text: string
): Promise<{ mime: string; bytes: Buffer }> {
  const phrase = text.trim();
  if (!phrase) {
    throw new Error('Դատարկ տեքստ');
  }

  let lastError: unknown;
  for (const voice of EDGE_VOICES) {
    try {
      const bytes = await synthesizeWithVoice(voice, phrase);
      return { mime: 'audio/mpeg', bytes };
    } catch (err) {
      lastError = err;
    }
  }

  const message =
    lastError instanceof Error ? lastError.message : 'Edge TTS սխալ';
  throw new Error(message);
}
