'use client';

import Image, { type ImageProps } from 'next/image';
import {
  autoImageLoader,
  createLocalImageLoader,
  isLocalUploadSrc,
  type ImageVariant,
} from '@/lib/image-url';

type SmartImageProps = Omit<ImageProps, 'loader'> & {
  /** Crop aspect for local uploads. poster=2:3, square=1:1, wide=16:9, auto=resize by width. */
  variant?: ImageVariant;
};

/**
 * next/image wrapper: local `/api/files` images are resized/cropped to the
 * requested display width (and aspect) so small cards do not download full posters.
 */
export default function SmartImage({
  variant = 'auto',
  src,
  ...props
}: SmartImageProps) {
  const srcStr = typeof src === 'string' ? src : '';
  const useLocal =
    typeof src === 'string' && isLocalUploadSrc(srcStr) && !props.unoptimized;

  const loader = useLocal
    ? variant === 'auto'
      ? autoImageLoader
      : createLocalImageLoader(variant)
    : undefined;

  return <Image src={src} loader={loader} {...props} />;
}
