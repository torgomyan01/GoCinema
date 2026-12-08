import { Metadata } from 'next';
import { unstable_noStore } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isAdminRole } from '@/lib/roles';
import { redirect, notFound } from 'next/navigation';
import AdminLayout from '@/components/admin/admin-layout';
import AdminScannerClient from '@/components/admin/admin-scanner-client';
import { getScannerSession } from '@/app/actions/scanner-sessions';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Սպասարկում - Հաճախորդի մուտք - GoCinema',
};

export default async function AdminScannerServePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  unstable_noStore();

  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/account');
  }

  const user = session.user as any;
  if (!isAdminRole(user?.role)) {
    redirect('/account');
  }

  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isFinite(sessionId) || sessionId <= 0) {
    notFound();
  }

  const result = await getScannerSession(sessionId);
  if (!result.success || !result.session) {
    notFound();
  }

  if (result.session.status !== 'open') {
    redirect('/admin/scanner');
  }

  const scannerSession = result.session;

  return (
    <AdminLayout
      user={{
        id: user.id,
        name: user.name || null,
        email: user.email || null,
        phone: user.phone || null,
        role: user.role,
      }}
    >
      <AdminScannerClient
        user={{
          id: user.id,
          name: user.name || null,
          email: user.email || null,
          phone: user.phone || null,
          role: user.role,
        }}
        session={{
          id: scannerSession.id,
          qrCode: scannerSession.qrCode,
          status: scannerSession.status,
          customerName: scannerSession.customerName,
          customerPhone: scannerSession.customerPhone,
          movieTitle: scannerSession.movieTitle,
        }}
      />
    </AdminLayout>
  );
}
