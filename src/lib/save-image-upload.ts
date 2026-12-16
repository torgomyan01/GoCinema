import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { compressImageBuffer } from '@/lib/compress-image';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/pjpeg': 'jpg',
};

export async function saveImageBuffer(
  buffer: Buffer,
  _ext?: string
): Promise<string> {
  const uploadDir = join(process.cwd(), 'uploads');
  if (!existsSync(uploadDir)) {
    await mkdir(uploadDir, { recursive: true });
  }

  const compressed = await compressImageBuffer(buffer);
  const filename = `${Date.now()}-${randomBytes(8).toString('hex')}.${compressed.ext}`;
  await writeFile(join(uploadDir, filename), compressed.buffer);
  return `/api/files/${filename}`;
}

function mimeFromExt(ext: string): string | null {
  const normalized = ext.toLowerCase().replace(/^\./, '');
  if (normalized === 'jpg' || normalized === 'jpeg' || normalized === 'jfif') {
    return 'image/jpeg';
  }
  if (normalized === 'png') return 'image/png';
  if (normalized === 'webp') return 'image/webp';
  if (normalized === 'gif') return 'image/gif';
  return null;
}

export async function saveImageFile(
  file: File
): Promise<{ url: string } | { error: string }> {
  if (!file || file.size <= 0) {
    return { error: 'Նկարը դատարկ է' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: 'Նկարի չափը չպետք է գերազանցի 5MB' };
  }

  const nameExt = (file.name.split('.').pop() || '').toLowerCase();
  const mime = EXT_BY_MIME[file.type] ? file.type : mimeFromExt(nameExt);
  const ext = mime ? EXT_BY_MIME[mime] : null;
  if (!mime || !ext) {
    return { error: 'Միայն JPEG, PNG, WebP կամ GIF նկար' };
  }
  if (
    file.type &&
    file.type !== 'application/octet-stream' &&
    !EXT_BY_MIME[file.type]
  ) {
    return { error: 'Միայն JPEG, PNG, WebP կամ GIF նկար' };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) {
    return { error: 'Նկարի չափը չպետք է գերազանցի 5MB' };
  }
  const url = await saveImageBuffer(buffer, ext);
  return { url };
}

function isPublicHttpUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === 'metadata.google.internal'
  ) {
    return null;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    const parts = [a, b, Number(ipv4[3]), Number(ipv4[4])];
    if (parts.some((n) => n > 255)) return null;
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return null;
    }
  }
  if (host.includes(':')) {
    if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
      return null;
    }
  }
  return url;
}

async function fetchPublicImage(
  rawUrl: string
): Promise<{ buffer: Buffer; ext: string } | { error: string }> {
  let current = isPublicHttpUrl(rawUrl);
  if (!current) return { error: 'Նկարի հասցեն թույլատրված չէ' };

  for (let hop = 0; hop < 3; hop++) {
    let res: Response;
    try {
      res = await fetch(current.toString(), {
        redirect: 'manual',
        signal: AbortSignal.timeout(15_000),
        headers: { 'User-Agent': 'GoCinema-content-agent' },
      });
    } catch {
      return { error: 'Նկարը ներբեռնել չհաջողվեց' };
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return { error: 'Նկարը ներբեռնել չհաջողվեց' };
      const next = isPublicHttpUrl(new URL(loc, current).toString());
      if (!next) return { error: 'Նկարի հասցեն թույլատրված չէ' };
      current = next;
      continue;
    }

    if (!res.ok) return { error: 'Նկարը ներբեռնել չհաջողվեց' };

    const type = (res.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const ext = EXT_BY_MIME[type];
    if (!ext) return { error: 'Միայն JPEG, PNG, WebP կամ GIF նկար' };

    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > MAX_IMAGE_BYTES) {
      return { error: 'Նկարի չափը չպետք է գերազանցի 5MB' };
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > MAX_IMAGE_BYTES) {
      return { error: 'Նկարի չափը չպետք է գերազանցի 5MB' };
    }
    return { buffer, ext };
  }

  return { error: 'Նկարը ներբեռնել չհաջողվեց' };
}

/** data URL, կամ հանրային http(s) հասցե → պահված `/api/files/...` */
export async function saveImageFromAgentField(
  value: string
): Promise<{ url: string } | { error: string }> {
  const raw = value.trim();
  if (!raw) return { error: 'Նկարը դատարկ է' };

  const dataUrl = raw.match(
    /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([a-z0-9+/=\r\n]+)$/i
  );
  if (dataUrl) {
    const mime = dataUrl[1].toLowerCase();
    const ext = EXT_BY_MIME[mime];
    if (!ext) return { error: 'Միայն JPEG, PNG, WebP կամ GIF նկար' };
    let buffer: Buffer;
    try {
      buffer = Buffer.from(dataUrl[2].replace(/\s/g, ''), 'base64');
    } catch {
      return { error: 'Նկարի base64-ը սխալ է' };
    }
    if (buffer.length === 0) return { error: 'Նկարը դատարկ է' };
    if (buffer.length > MAX_IMAGE_BYTES) {
      return { error: 'Նկարի չափը չպետք է գերազանցի 5MB' };
    }
    const url = await saveImageBuffer(buffer, ext);
    return { url };
  }

  if (/^https?:\/\//i.test(raw)) {
    const downloaded = await fetchPublicImage(raw);
    if ('error' in downloaded) return downloaded;
    const url = await saveImageBuffer(downloaded.buffer, downloaded.ext);
    return { url };
  }

  return {
    error:
      'Նկարը ուղարկիր ֆայլով, data:image/...;base64,... տեսքով, կամ https հասցեով',
  };
}
