import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';
import { requireStaff } from '@/lib/require-auth';
import { saveImageFile } from '@/lib/save-image-upload';

const IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
];
const IMAGE_EXTS = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif'];
const DOCUMENT_TYPES = [
  ...IMAGE_TYPES,
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export async function POST(request: NextRequest) {
  try {
    if (!(await requireStaff())) {
      return NextResponse.json({ error: 'Մուտքն արգելված է' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'Ֆայլը չի ներբեռնվել' },
        { status: 400 }
      );
    }

    const kind = String(formData.get('kind') || 'image');
    const allowedExts =
      kind === 'document'
        ? [...IMAGE_EXTS, 'pdf', 'doc', 'docx']
        : IMAGE_EXTS;
    const fileExtension = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowedExts.includes(fileExtension)) {
      return NextResponse.json(
        { error: 'Ֆայլի տեսակը թույլատրված չէ' },
        { status: 400 }
      );
    }

    const allowedTypes = kind === 'document' ? DOCUMENT_TYPES : IMAGE_TYPES;
    const typeOk =
      allowedTypes.includes(file.type) || (kind === 'document' && !file.type);
    if (!typeOk) {
      return NextResponse.json(
        {
          error:
            kind === 'document'
              ? 'Թույլատրվում են PDF, Word և նկար ֆայլեր'
              : 'Միայն նկարների ֆայլեր են թույլատրված (JPEG, PNG, WebP, GIF)',
        },
        { status: 400 }
      );
    }

    const maxSize = (kind === 'document' ? 15 : 5) * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        {
          error:
            kind === 'document'
              ? 'Ֆայլի չափը չպետք է գերազանցի 15MB'
              : 'Ֆայլի չափը չպետք է գերազանցի 5MB',
        },
        { status: 400 }
      );
    }

    const isImage =
      IMAGE_TYPES.includes(file.type) || IMAGE_EXTS.includes(fileExtension);

    // All images (admin + agent paths via this API) are compressed to WebP
    if (isImage) {
      const saved = await saveImageFile(file);
      if ('error' in saved) {
        return NextResponse.json({ error: saved.error }, { status: 400 });
      }
      const filename = saved.url.replace('/api/files/', '');
      return NextResponse.json({
        success: true,
        url: saved.url,
        filename,
        originalName: file.name,
      });
    }

    // Non-image documents (PDF / Word) — store as-is
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = join(process.cwd(), 'uploads');
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 15);
    const filename = `${timestamp}-${randomString}.${fileExtension}`;
    await writeFile(join(uploadDir, filename), buffer);

    return NextResponse.json({
      success: true,
      url: `/api/files/${filename}`,
      filename,
      originalName: file.name,
    });
  } catch (error: unknown) {
    console.error('[Upload API] Error:', error);
    return NextResponse.json(
      { error: 'Ֆայլի ներբեռնումը ձախողվեց' },
      { status: 500 }
    );
  }
}
