'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isStaffRole } from '@/lib/roles';
import { getOrderOrTicketByQR } from '@/app/actions/scanner';

async function requireStaff() {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id?: string; name?: string | null; role?: string }
    | undefined;
  if (!user?.id || !isStaffRole(user.role)) {
    return null;
  }
  return user;
}

export type ScannerSessionListItem = {
  id: number;
  qrCode: string;
  refType: string;
  orderId: number | null;
  ticketId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  movieTitle: string | null;
  seatSummary: string | null;
  openedByName: string | null;
  lastSeenAt: Date;
  createdAt: Date;
};

function seatSummaryFromData(
  type: 'order' | 'ticket',
  data: any
): string | null {
  if (type === 'order' && Array.isArray(data?.tickets)) {
    const seats = data.tickets
      .map((t: any) =>
        t.seat ? `${t.seat.row}${t.seat.number}` : null
      )
      .filter(Boolean);
    return seats.length ? seats.join(', ') : null;
  }
  if (data?.seat) {
    return `${data.seat.row}${data.seat.number}`;
  }
  return null;
}

function movieTitleFromData(type: 'order' | 'ticket', data: any): string | null {
  if (type === 'order') {
    return data?.tickets?.[0]?.screening?.movie?.title || null;
  }
  return data?.screening?.movie?.title || null;
}

/**
 * Բացում է սպասարկման սեսիա QR/որոնման արդյունքով։
 * Եթե նույն պատվերի համար արդեն կա բաց սեսիա՝ վերադարձնում է այն։
 */
export async function openScannerSession(qrInput: string) {
  const staff = await requireStaff();
  if (!staff) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const lookup = await getOrderOrTicketByQR(qrInput);
  if (!lookup.success || !lookup.data || !lookup.type) {
    return {
      success: false as const,
      error: lookup.error || 'QR կոդը չի գտնվել',
    };
  }

  const refType = lookup.type as 'order' | 'ticket';
  const data = lookup.data as any;
  const orderId = refType === 'order' ? Number(data.id) : data.orderId ?? null;
  const ticketId = refType === 'ticket' ? Number(data.id) : null;
  const qrCode =
    refType === 'order' ? `ORDER-${data.id}` : `TICKET-${data.id}`;

  const existing = await prisma.scannerSession.findFirst({
    where: {
      status: 'open',
      OR: [
        { qrCode },
        ...(orderId ? [{ orderId, refType: 'order' as const }] : []),
      ],
    },
    orderBy: { lastSeenAt: 'desc' },
  });

  if (existing) {
    const updated = await prisma.scannerSession.update({
      where: { id: existing.id },
      data: {
        lastSeenAt: new Date(),
        customerName: data.user?.name ?? existing.customerName,
        customerPhone: data.user?.phone ?? existing.customerPhone,
        movieTitle: movieTitleFromData(refType, data) ?? existing.movieTitle,
        seatSummary: seatSummaryFromData(refType, data) ?? existing.seatSummary,
      },
    });
    revalidatePath('/admin/scanner');
    revalidatePath(`/admin/scanner/serve/${updated.id}`);
    return {
      success: true as const,
      sessionId: updated.id,
      reused: true as const,
      qrCode: updated.qrCode,
    };
  }

  const created = await prisma.scannerSession.create({
    data: {
      status: 'open',
      qrCode,
      refType,
      orderId,
      ticketId,
      customerName: data.user?.name ?? null,
      customerPhone: data.user?.phone ?? null,
      movieTitle: movieTitleFromData(refType, data),
      seatSummary: seatSummaryFromData(refType, data),
      openedById: Number(staff.id) || null,
      openedByName: staff.name || null,
      lastSeenAt: new Date(),
    },
  });

  revalidatePath('/admin/scanner');
  return {
    success: true as const,
    sessionId: created.id,
    reused: false as const,
    qrCode: created.qrCode,
  };
}

export async function listOpenScannerSessions() {
  const staff = await requireStaff();
  if (!staff) {
    return { success: false as const, error: 'Մուտքն արգելված է', sessions: [] as ScannerSessionListItem[] };
  }

  const sessions = await prisma.scannerSession.findMany({
    where: { status: 'open' },
    orderBy: { lastSeenAt: 'desc' },
    take: 50,
  });

  return {
    success: true as const,
    sessions: sessions as ScannerSessionListItem[],
  };
}

export async function getScannerSession(sessionId: number) {
  const staff = await requireStaff();
  if (!staff) {
    return { success: false as const, error: 'Մուտքն արգելված է', session: null };
  }

  const session = await prisma.scannerSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    return { success: false as const, error: 'Սեսիան չի գտնվել', session: null };
  }

  if (session.status === 'open') {
    await prisma.scannerSession.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    });
  }

  return { success: true as const, session };
}

export async function closeScannerSession(sessionId: number) {
  const staff = await requireStaff();
  if (!staff) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const session = await prisma.scannerSession.findUnique({
    where: { id: sessionId },
  });
  if (!session) {
    return { success: false as const, error: 'Սեսիան չի գտնվել' };
  }

  await prisma.scannerSession.update({
    where: { id: sessionId },
    data: {
      status: 'closed',
      closedAt: new Date(),
      lastSeenAt: new Date(),
    },
  });

  revalidatePath('/admin/scanner');
  revalidatePath(`/admin/scanner/serve/${sessionId}`);
  return { success: true as const };
}

export async function touchScannerSession(sessionId: number) {
  const staff = await requireStaff();
  if (!staff) return { success: false as const };

  await prisma.scannerSession.updateMany({
    where: { id: sessionId, status: 'open' },
    data: { lastSeenAt: new Date() },
  });
  return { success: true as const };
}
