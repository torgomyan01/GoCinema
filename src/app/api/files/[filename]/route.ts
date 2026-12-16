import { NextRequest, NextResponse } from 'next/server';
import { readFile, unlink, mkdir, writeFile, stat } from 'fs/promises';
import { join, extname } from 'path';
import { existsSync } from 'fs';
import sharp from 'sharp';
import { requireStaff } from '@/lib/require-auth';

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const IMAGE_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.jfif',
  '.png',
  '.webp',
  '.gif',
]);

function guardFilename(filename: string): boolean {
  return (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  );
}

function clampInt(raw: string | null, min: number, max: number): number | null {
  if (raw == null || raw === '') return null;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(max, Math.max(min, n));
}

function resolveSourcePath(filename: string): string | null {
  const primary = join(process.cwd(), 'uploads', filename);
  if (existsSync(primary)) return primary;
  const legacy = join(process.cwd(), 'public', 'upload', filename);
  if (existsSync(legacy)) return legacy;
  return null;
}

async function resizeImageCached(args: {
  filePath: string;
  filename: string;
  w: number | null;
  h: number | null;
  fit: 'cover' | 'inside';
  quality: number;
}): Promise<{ buffer: Buffer; contentType: string }> {
  const { filePath, filename, w, h, fit, quality } = args;

  const cacheDir = join(process.cwd(), 'uploads', '.img-cache');
  if (!existsSync(cacheDir)) {
    await mkdir(cacheDir, { recursive: true });
  }

  const cacheKey = `${filename}.${w || 0}x${h || 0}_${fit}_q${quality}.webp`;
  const cachePath = join(cacheDir, cacheKey);
  const srcStat = await stat(filePath);

  if (existsSync(cachePath)) {
    const cacheStat = await stat(cachePath);
    if (cacheStat.mtimeMs >= srcStat.mtimeMs) {
      return {
        buffer: await readFile(cachePath),
        contentType: 'image/webp',
      };
    }
  }

  let pipeline = sharp(filePath, { failOn: 'none', animated: false }).rotate();

  pipeline = pipeline.resize({
    width: w ?? undefined,
    height: h ?? undefined,
    fit,
    position: 'centre',
    withoutEnlargement: fit === 'inside',
  });

  const buffer = await pipeline.webp({ quality, effort: 4 }).toBuffer();
  try {
    await writeFile(cachePath, buffer);
  } catch {
    /* cache write is best-effort */
  }

  return { buffer, contentType: 'image/webp' };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    if (guardFilename(filename)) {
      return NextResponse.json(
        { error: 'Անվավեր ֆայլի անուն' },
        { status: 400 }
      );
    }

    const filePath = resolveSourcePath(filename);
    if (!filePath) {
      return NextResponse.json({ error: 'Ֆայլը չի գտնվել' }, { status: 404 });
    }

    const ext = extname(filename).toLowerCase();
    const { searchParams } = request.nextUrl;
    const wantsResize =
      IMAGE_EXTS.has(ext) &&
      (searchParams.has('w') || searchParams.has('h'));

    if (wantsResize) {
      const w = clampInt(searchParams.get('w'), 16, 2400);
      const h = clampInt(searchParams.get('h'), 16, 2400);
      if (!w && !h) {
        return NextResponse.json({ error: 'Անվավեր չափ' }, { status: 400 });
      }

      const fit =
        searchParams.get('fit') === 'cover' ? 'cover' : ('inside' as const);
      const quality = clampInt(searchParams.get('q'), 40, 90) ?? 75;

      const { buffer, contentType } = await resizeImageCached({
        filePath,
        filename,
        w,
        h,
        fit,
        quality,
      });

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const fileBuffer = await readFile(filePath);
    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    };
    if (ext === '.pdf' || ext === '.doc' || ext === '.docx') {
      headers['Content-Disposition'] = `inline; filename="${filename}"`;
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers,
    });
  } catch (error: unknown) {
    console.error('[Files API GET] Error:', error);
    return NextResponse.json(
      { error: 'Ֆայլի կարդումը ձախողվեց' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    if (!(await requireStaff())) {
      return NextResponse.json({ error: 'Մուտքն արգելված է' }, { status: 401 });
    }

    const { filename } = await params;

    if (guardFilename(filename)) {
      return NextResponse.json(
        { error: 'Անվավեր ֆայլի անուն' },
        { status: 400 }
      );
    }

    const filePath = join(process.cwd(), 'uploads', filename);

    if (!existsSync(filePath)) {
      return NextResponse.json({ error: 'Ֆայլը չի գտնվել' }, { status: 404 });
    }

    await unlink(filePath);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('[Files API DELETE] Error:', error);
    return NextResponse.json(
      { error: 'Ֆայլի ջնջումը ձախողվեց' },
      { status: 500 }
    );
  }
}
