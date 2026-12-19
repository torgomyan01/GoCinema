import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSecretSantaBySlideToken } from '@/app/actions/secret-santa';
import SecretSantaLiveClient from '@/components/secret-santa/secret-santa-live-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Secret Santa Live · GoCinema',
  robots: { index: false, follow: false },
};

export default async function SecretSantaLivePage({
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
          background: #000000 !important;
          overflow: hidden;
        }
      `}</style>
      <SecretSantaLiveClient
        slideToken={token}
        title={result.event.title}
        pairs={result.event.pairs}
        initialIndex={result.event.currentIndex}
        initialStarted={result.event.started}
      />
    </>
  );
}
