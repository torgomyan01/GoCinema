import { createHash } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { isLikelyMp3 } from '@/lib/mp3-audio';

const STORE_DIR = path.join(process.cwd(), 'storage', 'secret-santa-tts');

function filePath(voice: string, phrase: string) {
  const hash = createHash('sha256')
    .update(`${voice}::${phrase}`)
    .digest('hex');
  return path.join(STORE_DIR, `${hash}.mp3`);
}

export async function readStoredSecretSantaTts(
  voice: string,
  phrase: string
): Promise<Buffer | null> {
  try {
    const bytes = await readFile(filePath(voice, phrase));
    return isLikelyMp3(bytes) ? bytes : null;
  } catch {
    return null;
  }
}

export async function writeStoredSecretSantaTts(
  voice: string,
  phrase: string,
  bytes: Buffer
) {
  if (!isLikelyMp3(bytes)) return;
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(filePath(voice, phrase), bytes);
}
