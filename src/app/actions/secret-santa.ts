'use server';

import { getServerSession } from 'next-auth';
import { revalidatePath } from 'next/cache';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isAdminRole } from '@/lib/roles';
import {
  createSecretSantaToken,
  normalizeParticipantNames,
  parseNamesFromText,
  shuffleSecretSantaPairs,
  type SecretSantaPairDraft,
} from '@/lib/secret-santa';

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdminRole(user.role)) return null;
  return user;
}

export type SecretSantaPairRow = {
  id: number;
  giverName: string;
  receiverName: string;
  sortOrder: number;
};

export type SecretSantaEventRow = {
  id: number;
  bookingId: number;
  title: string;
  editToken: string;
  slideToken: string;
  pairs: SecretSantaPairRow[];
  booking: {
    id: number;
    customerName: string;
    packageType: string;
    startTime: string;
  };
};

function mapEvent(event: {
  id: number;
  bookingId: number;
  title: string;
  editToken: string;
  slideToken: string;
  pairs: {
    id: number;
    giverName: string;
    receiverName: string;
    sortOrder: number;
  }[];
  booking: {
    id: number;
    customerName: string;
    packageType: string;
    startTime: Date;
  };
}): SecretSantaEventRow {
  return {
    id: event.id,
    bookingId: event.bookingId,
    title: event.title,
    editToken: event.editToken,
    slideToken: event.slideToken,
    pairs: event.pairs
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => ({
        id: p.id,
        giverName: p.giverName,
        receiverName: p.receiverName,
        sortOrder: p.sortOrder,
      })),
    booking: {
      id: event.booking.id,
      customerName: event.booking.customerName,
      packageType: event.booking.packageType,
      startTime: event.booking.startTime.toISOString(),
    },
  };
}

const EVENT_INCLUDE = {
  pairs: true,
  booking: {
    select: {
      id: true,
      customerName: true,
      packageType: true,
      startTime: true,
    },
  },
} as const;

async function ensureEventForBooking(bookingId: number) {
  const existing = await prisma.secretSantaEvent.findUnique({
    where: { bookingId },
    include: EVENT_INCLUDE,
  });
  if (existing) return existing;

  const booking = await prisma.packageBooking.findUnique({
    where: { id: bookingId },
    select: { id: true, customerName: true },
  });
  if (!booking) return null;

  return prisma.secretSantaEvent.create({
    data: {
      bookingId,
      title: `Secret Santa · ${booking.customerName}`,
      editToken: createSecretSantaToken(),
      slideToken: createSecretSantaToken(),
      currentIndex: -1,
    },
    include: EVENT_INCLUDE,
  });
}

async function replacePairs(eventId: number, pairs: SecretSantaPairDraft[]) {
  await prisma.$transaction(async (tx) => {
    await tx.secretSantaPair.deleteMany({ where: { eventId } });
    if (pairs.length === 0) return;
    await tx.secretSantaPair.createMany({
      data: pairs.map((p) => ({
        eventId,
        giverName: p.giverName.slice(0, 120),
        receiverName: p.receiverName.slice(0, 120),
        sortOrder: p.sortOrder,
      })),
    });
  });
}

/** Ադմին՝ բացել/ստեղծել Secret Santa պատվերի համար */
export async function getOrCreateSecretSantaForBooking(bookingId: number) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const id = Number(bookingId);
  if (!Number.isFinite(id) || id <= 0) {
    return { success: false as const, error: 'Անվավեր պատվեր' };
  }

  const event = await ensureEventForBooking(id);
  if (!event) {
    return { success: false as const, error: 'Պատվերը չի գտնվել' };
  }

  return { success: true as const, event: mapEvent(event) };
}

export async function updateSecretSantaTitle(eventId: number, title: string) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const trimmed = title.trim().slice(0, 255) || 'Secret Santa';
  const updated = await prisma.secretSantaEvent.update({
    where: { id: eventId },
    data: { title: trimmed },
    include: EVENT_INCLUDE,
  });

  revalidatePath('/admin/packages');
  return { success: true as const, event: mapEvent(updated) };
}

/** Ադմին կամ հաճախորդ՝ պահել զույգերը ձեռքով */
export async function saveSecretSantaPairs(input: {
  eventId?: number;
  editToken?: string;
  pairs: { giverName: string; receiverName: string }[];
}) {
  const admin = await requireAdmin();
  let event =
    input.eventId != null
      ? await prisma.secretSantaEvent.findUnique({
          where: { id: input.eventId },
          include: EVENT_INCLUDE,
        })
      : null;

  if (!event && input.editToken) {
    event = await prisma.secretSantaEvent.findUnique({
      where: { editToken: input.editToken },
      include: EVENT_INCLUDE,
    });
  }

  if (!event) {
    return { success: false as const, error: 'Secret Santa-ն չի գտնվել' };
  }

  if (!admin && input.editToken !== event.editToken) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }
  if (!admin && !input.editToken) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const cleaned = input.pairs
    .map((p, i) => ({
      giverName: p.giverName.replace(/\s+/g, ' ').trim().slice(0, 120),
      receiverName: p.receiverName.replace(/\s+/g, ' ').trim().slice(0, 120),
      sortOrder: i,
    }))
    .filter((p) => p.giverName && p.receiverName);

  if (cleaned.length === 0) {
    await replacePairs(event.id, []);
  } else {
    await replacePairs(event.id, cleaned);
  }

  const refreshed = await prisma.secretSantaEvent.findUniqueOrThrow({
    where: { id: event.id },
    include: EVENT_INCLUDE,
  });

  revalidatePath('/admin/packages');
  return { success: true as const, event: mapEvent(refreshed) };
}

/** Անունների ցանկից ավտո-խառնում (ոչ ոք ինքն իրեն) */
export async function shuffleSecretSantaFromNames(input: {
  eventId?: number;
  editToken?: string;
  namesText: string;
}) {
  const admin = await requireAdmin();
  let event =
    input.eventId != null
      ? await prisma.secretSantaEvent.findUnique({
          where: { id: input.eventId },
          include: EVENT_INCLUDE,
        })
      : null;

  if (!event && input.editToken) {
    event = await prisma.secretSantaEvent.findUnique({
      where: { editToken: input.editToken },
      include: EVENT_INCLUDE,
    });
  }

  if (!event) {
    return { success: false as const, error: 'Secret Santa-ն չի գտնվել' };
  }
  if (!admin && input.editToken !== event.editToken) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }
  if (!admin && !input.editToken) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const names = parseNamesFromText(input.namesText);
  if (names.length < 2) {
    return {
      success: false as const,
      error: 'Առնվազն 2 մասնակից է պետք',
    };
  }

  const pairs = shuffleSecretSantaPairs(names);
  if (!pairs) {
    return { success: false as const, error: 'Խառնել չհաջողվեց' };
  }

  await replacePairs(event.id, pairs);

  const refreshed = await prisma.secretSantaEvent.findUniqueOrThrow({
    where: { id: event.id },
    include: EVENT_INCLUDE,
  });

  revalidatePath('/admin/packages');
  return { success: true as const, event: mapEvent(refreshed) };
}

/** Վերախառնել արդեն պահված մասնակիցներին */
export async function reshuffleSecretSanta(input: {
  eventId?: number;
  editToken?: string;
}) {
  const admin = await requireAdmin();
  let event =
    input.eventId != null
      ? await prisma.secretSantaEvent.findUnique({
          where: { id: input.eventId },
          include: EVENT_INCLUDE,
        })
      : null;

  if (!event && input.editToken) {
    event = await prisma.secretSantaEvent.findUnique({
      where: { editToken: input.editToken },
      include: EVENT_INCLUDE,
    });
  }

  if (!event) {
    return { success: false as const, error: 'Secret Santa-ն չի գտնվել' };
  }
  if (!admin && input.editToken !== event.editToken) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }
  if (!admin && !input.editToken) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const names = normalizeParticipantNames(event.pairs.map((p) => p.giverName));
  if (names.length < 2) {
    return {
      success: false as const,
      error: 'Նախ ավելացրեք առնվազն 2 մասնակից',
    };
  }

  const pairs = shuffleSecretSantaPairs(names);
  if (!pairs) {
    return { success: false as const, error: 'Խառնել չհաջողվեց' };
  }

  await replacePairs(event.id, pairs);

  const refreshed = await prisma.secretSantaEvent.findUniqueOrThrow({
    where: { id: event.id },
    include: EVENT_INCLUDE,
  });

  revalidatePath('/admin/packages');
  return { success: true as const, event: mapEvent(refreshed) };
}

export async function regenerateSecretSantaTokens(eventId: number) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false as const, error: 'Մուտքն արգելված է' };
  }

  const updated = await prisma.secretSantaEvent.update({
    where: { id: eventId },
    data: {
      editToken: createSecretSantaToken(),
      slideToken: createSecretSantaToken(),
    },
    include: EVENT_INCLUDE,
  });

  revalidatePath('/admin/packages');
  return { success: true as const, event: mapEvent(updated) };
}

/** Հանրային՝ լրացման էջ */
export async function getSecretSantaByEditToken(editToken: string) {
  const token = (editToken || '').trim();
  if (!token) {
    return { success: false as const, error: 'Անվավեր հղում' };
  }

  const event = await prisma.secretSantaEvent.findUnique({
    where: { editToken: token },
    include: EVENT_INCLUDE,
  });
  if (!event) {
    return { success: false as const, error: 'Հղումը անվավեր է կամ ժամկետանց' };
  }

  return {
    success: true as const,
    event: {
      title: event.title,
      editToken: event.editToken,
      pairs: event.pairs
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((p) => ({
          giverName: p.giverName,
          receiverName: p.receiverName,
          sortOrder: p.sortOrder,
        })),
      customerName: event.booking.customerName,
      startTime: event.booking.startTime.toISOString(),
    },
  };
}

/** Հանրային՝ պրոյեկտոր սլայդ + պուլտ */
export async function getSecretSantaBySlideToken(slideToken: string) {
  const token = (slideToken || '').trim();
  if (!token) {
    return { success: false as const, error: 'Անվավեր հղում' };
  }

  const event = await prisma.secretSantaEvent.findUnique({
    where: { slideToken: token },
    include: {
      pairs: true,
      booking: { select: { customerName: true } },
    },
  });
  if (!event) {
    return { success: false as const, error: 'Հղումը անվավեր է կամ ժամկետանց' };
  }

  const pairs = event.pairs
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => ({
      giverName: p.giverName,
      receiverName: p.receiverName,
    }));

  const max = Math.max(0, pairs.length - 1);
  const started = event.currentIndex >= 0;
  const currentIndex = started
    ? Math.min(event.currentIndex, max)
    : 0;

  return {
    success: true as const,
    event: {
      title: event.title,
      customerName: event.booking.customerName,
      currentIndex,
      started,
      pairs,
    },
  };
}

/** Թեթև poll՝ պրոյեկտորի էկրանի համար */
export async function getSecretSantaSlideIndex(slideToken: string) {
  const token = (slideToken || '').trim();
  if (!token) {
    return { success: false as const, error: 'Անվավեր հղում' };
  }

  const event = await prisma.secretSantaEvent.findUnique({
    where: { slideToken: token },
    select: {
      currentIndex: true,
      _count: { select: { pairs: true } },
    },
  });
  if (!event) {
    return { success: false as const, error: 'Հղումը անվավեր է' };
  }

  const max = Math.max(0, event._count.pairs - 1);
  const started = event.currentIndex >= 0;
  return {
    success: true as const,
    currentIndex: started ? Math.min(event.currentIndex, max) : 0,
    started,
    total: event._count.pairs,
  };
}

/** Պուլտ՝ սկսել / հաջորդ / նախորդ / reset */
export async function stepSecretSantaSlide(input: {
  slideToken: string;
  direction: 'next' | 'prev' | 'reset' | 'start';
}) {
  const token = (input.slideToken || '').trim();
  if (!token) {
    return { success: false as const, error: 'Անվավեր հղում' };
  }

  const event = await prisma.secretSantaEvent.findUnique({
    where: { slideToken: token },
    select: {
      id: true,
      currentIndex: true,
      _count: { select: { pairs: true } },
    },
  });
  if (!event) {
    return { success: false as const, error: 'Հղումը անվավեր է' };
  }

  const total = event._count.pairs;
  if (total <= 0) {
    return { success: false as const, error: 'Զույգեր չկան' };
  }

  const started = event.currentIndex >= 0;
  let nextIndex = event.currentIndex;

  if (input.direction === 'reset') {
    nextIndex = -1;
  } else if (input.direction === 'start') {
    nextIndex = 0;
  } else if (!started) {
    return {
      success: true as const,
      currentIndex: 0,
      started: false,
      total,
    };
  } else if (input.direction === 'next') {
    nextIndex = (event.currentIndex + 1) % total;
  } else {
    nextIndex = (event.currentIndex - 1 + total) % total;
  }

  await prisma.secretSantaEvent.update({
    where: { id: event.id },
    data: { currentIndex: nextIndex },
  });

  return {
    success: true as const,
    currentIndex: nextIndex < 0 ? 0 : nextIndex,
    started: nextIndex >= 0,
    total,
  };
}
