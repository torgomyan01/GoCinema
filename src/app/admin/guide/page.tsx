import { Metadata } from 'next';
import { unstable_noStore } from 'next/cache';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { isAdminRole } from '@/lib/roles';
import AdminLayout from '@/components/admin/admin-layout';
import AdminGuideClient from '@/components/admin/admin-guide-client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Հրահանգներ - Ադմինիստրատոր - GoCinema',
  description: 'Ադմինի աշխատանքի կարգը և ագենտի API-ները',
};

function siteOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    'https://gocinema.am';
  return raw.trim().replace(/\/$/, '');
}

export default async function AdminGuidePage() {
  unstable_noStore();

  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/account');

  const user = session.user as {
    id: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    role: string;
  };
  if (!isAdminRole(user.role)) redirect('/account');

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
      <AdminGuideClient origin={siteOrigin()} />
    </AdminLayout>
  );
}
