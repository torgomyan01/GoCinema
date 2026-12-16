import type { ImageLoader } from 'next/image';

export type ImageFit = 'cover' | 'inside';
export type ImageVariant = 'poster' | 'square' | 'wide' | 'auto';

const LOCAL_PREFIXES = ['/api/files/', '/upload/'];

/** Local upload URL (or bare filename) that our files API can resize. */
export function isLocalUploadSrc(src: string): boolean {
  if (!src || src.startsWith('data:') || /^https?:\/\//i.test(src)) {
    return false;
  }
  // Static assets under /images are not resized by /api/files
  if (src.startsWith('/images/')) return false;
  return (
    LOCAL_PREFIXES.some((p) => src.startsWith(p)) ||
    (!src.includes('/') && /\.(jpe?g|png|webp|gif|jfif)$/i.test(src))
  );
}

/** Normalize to `/api/files/<filename>` for the resize API. */
export function toFilesApiPath(src: string): string {
  if (src.startsWith('/api/files/')) return src.split('?')[0];
  if (src.startsWith('/upload/')) {
    return `/api/files/${src.replace('/upload/', '').split('?')[0]}`;
  }
  if (!src.includes('/')) return `/api/files/${src.split('?')[0]}`;
  return src.split('?')[0];
}

export function buildSizedImageUrl(
  src: string,
  opts: { w: number; h?: number; fit?: ImageFit; q?: number }
): string {
  if (!isLocalUploadSrc(src)) return src;

  const base = toFilesApiPath(src);
  const w = Math.max(1, Math.min(2400, Math.round(opts.w)));
  const params = new URLSearchParams();
  params.set('w', String(w));
  if (opts.h && opts.h > 0) {
    params.set(
      'h',
      String(Math.max(1, Math.min(2400, Math.round(opts.h))))
    );
  }
  if (opts.fit) params.set('fit', opts.fit);
  if (opts.q != null) {
    params.set(
      'q',
      String(Math.max(1, Math.min(100, Math.round(opts.q))))
    );
  }
  return `${base}?${params.toString()}`;
}

function heightForVariant(width: number, variant: ImageVariant): number | undefined {
  switch (variant) {
    case 'poster':
      return Math.round(width * 1.5); // 2:3
    case 'square':
      return width;
    case 'wide':
      return Math.round(width * (9 / 16));
    default:
      return undefined;
  }
}

/** Next.js Image loader — serves a cover/inside crop matching the requested width. */
export function createLocalImageLoader(
  variant: ImageVariant = 'auto'
): ImageLoader {
  return ({ src, width, quality }) => {
    if (!isLocalUploadSrc(src)) {
      const q = quality || 75;
      return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${q}`;
    }

    const w = Math.max(1, Math.min(1600, width));
    const h = heightForVariant(w, variant);
    const fit: ImageFit = variant === 'auto' ? 'inside' : 'cover';

    return buildSizedImageUrl(src, {
      w,
      h,
      fit,
      q: quality ?? 75,
    });
  };
}

export const posterImageLoader = createLocalImageLoader('poster');
export const squareImageLoader = createLocalImageLoader('square');
export const wideImageLoader = createLocalImageLoader('wide');
export const autoImageLoader = createLocalImageLoader('auto');

/** For raw `<img>` tags (admin lists): cover-crop to a small thumb. */
export function thumbUrl(
  src: string | null | undefined,
  width: number,
  height?: number
): string {
  if (!src) return '';
  if (!isLocalUploadSrc(src)) return src;
  const h = height ?? Math.round(width * 1.5);
  return buildSizedImageUrl(src, { w: width, h, fit: 'cover', q: 70 });
}
