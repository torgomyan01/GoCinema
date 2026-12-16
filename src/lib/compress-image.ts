import sharp from 'sharp';

/** Poster-friendly bounds — enough for cards/detail, small enough for fast loads. */
export const IMAGE_COMPRESS = {
  maxWidth: 1200,
  maxHeight: 1800,
  webpQuality: 78,
} as const;

export type CompressedImage = {
  buffer: Buffer;
  ext: 'webp' | 'gif';
  mime: 'image/webp' | 'image/gif';
};

/**
 * Resize + convert to WebP (static). Animated GIFs stay GIF with a mild resize.
 * Always returns a buffer suitable for disk storage.
 */
export async function compressImageBuffer(
  input: Buffer,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<CompressedImage> {
  const maxWidth = options?.maxWidth ?? IMAGE_COMPRESS.maxWidth;
  const maxHeight = options?.maxHeight ?? IMAGE_COMPRESS.maxHeight;
  const quality = options?.quality ?? IMAGE_COMPRESS.webpQuality;

  const meta = await sharp(input, { animated: true, failOn: 'none' }).metadata();
  const isAnimatedGif =
    meta.format === 'gif' && typeof meta.pages === 'number' && meta.pages > 1;

  if (isAnimatedGif) {
    const buffer = await sharp(input, { animated: true, failOn: 'none' })
      .rotate()
      .resize({
        width: maxWidth,
        height: maxHeight,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .gif({ effort: 4 })
      .toBuffer();
    return { buffer, ext: 'gif', mime: 'image/gif' };
  }

  const buffer = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({
      width: maxWidth,
      height: maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality, effort: 4 })
    .toBuffer();

  // Prefer the smaller result when the source was already a tiny WebP
  if (
    meta.format === 'webp' &&
    input.length > 0 &&
    buffer.length >= input.length &&
    (meta.width ?? 0) <= maxWidth &&
    (meta.height ?? 0) <= maxHeight
  ) {
    return { buffer: input, ext: 'webp', mime: 'image/webp' };
  }

  return { buffer, ext: 'webp', mime: 'image/webp' };
}

export function isCompressibleImageExt(ext: string): boolean {
  const e = ext.toLowerCase().replace(/^\./, '');
  return ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif'].includes(e);
}
