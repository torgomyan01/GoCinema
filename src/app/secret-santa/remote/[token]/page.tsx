import { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { getSecretSantaBySlideToken } from '@/app/actions/secret-santa';
import SecretSantaRemoteClient from '@/components/secret-santa/secret-santa-remote-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Secret Santa Պուլտ · GoCinema',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default async function SecretSantaRemotePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getSecretSantaBySlideToken(token);
  if (!result.success || !result.event) {
    notFound();
  }

  return (
    <>
      <style>{`
        html, body {
          background: #070b09 !important;
          overflow: auto;
        }
      `}</style>
      <SecretSantaRemoteClient
        slideToken={token}
        title={result.event.title}
        pairs={result.event.pairs}
        initialIndex={result.event.currentIndex}
        initialStarted={result.event.started}
      />
    </>
  );
}
