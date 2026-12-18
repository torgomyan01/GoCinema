import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSecretSantaByEditToken } from '@/app/actions/secret-santa';
import SecretSantaEditClient from '@/components/secret-santa/secret-santa-edit-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Secret Santa · լրացում - GoCinema',
  robots: { index: false, follow: false },
};

export default async function SecretSantaEditPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getSecretSantaByEditToken(token);
  if (!result.success || !result.event) {
    notFound();
  }

  return (
    <SecretSantaEditClient
      editToken={result.event.editToken}
      title={result.event.title}
      customerName={result.event.customerName}
      startTime={result.event.startTime}
      initialPairs={result.event.pairs.map((p) => ({
        giverName: p.giverName,
        receiverName: p.receiverName,
      }))}
    />
  );
}
