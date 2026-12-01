import { prisma } from '@/lib/prisma';
import { findPackageBookingConflictForScreening } from '@/app/actions/package-bookings';

export interface ScreeningWriteInput {
  movieId: number;
  hallId?: number;
  startTime: Date | string;
  endTime: Date | string;
  basePrice: number;
}

/** Միակ դահլիճը։ Չկա եղածը՝ ստեղծում է լռելյայնը։ */
export async function getDefaultHallId(): Promise<number> {
  let hall = await prisma.hall.findFirst({
    orderBy: { id: 'asc' },
  });

  if (!hall) {
    hall = await prisma.hall.create({
      data: {
        name: 'Գլխավոր դահլիճ',
        capacity: 80,
      },
    });
  }

  return hall.id;
}

export async function createScreeningRecord(data: ScreeningWriteInput) {
  try {
    if (!data.movieId || !data.startTime || !data.endTime) {
      return {
        success: false as const,
        error: 'Բոլոր պարտադիր դաշտերը պետք է լրացված լինեն',
      };
    }

    const hallId = data.hallId || (await getDefaultHallId());
    const startTime = new Date(data.startTime);
    const endTime = new Date(data.endTime);

    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      return {
        success: false as const,
        error: 'Սկզբի կամ ավարտի ժամը սխալ է',
      };
    }

    const overlapping = await prisma.screening.findFirst({
      where: {
        hallId,
        OR: [
          {
            startTime: { lte: startTime },
            endTime: { gte: startTime },
          },
          {
            startTime: { lte: endTime },
            endTime: { gte: endTime },
          },
          {
            startTime: { gte: startTime },
            endTime: { lte: endTime },
          },
        ],
      },
    });

    if (overlapping) {
      return {
        success: false as const,
        error: 'Այս ժամանակահատվածում դահլիճը արդեն զբաղված է',
      };
    }

    const packageConflict = await findPackageBookingConflictForScreening(
      startTime,
      endTime
    );
    if (packageConflict) {
      return {
        success: false as const,
        error: packageConflict,
      };
    }

    const screening = await prisma.screening.create({
      data: {
        movieId: data.movieId,
        hallId,
        startTime,
        endTime,
        basePrice: data.basePrice || 2000,
      },
      include: {
        movie: {
          select: {
            id: true,
            title: true,
            image: true,
            duration: true,
          },
        },
        hall: {
          select: {
            id: true,
            name: true,
            capacity: true,
          },
        },
      },
    });

    return {
      success: true as const,
      screening,
      message: 'Ցուցադրությունը հաջողությամբ ավելացվեց',
    };
  } catch (error) {
    console.error('[Create Screening] Error:', error);
    return {
      success: false as const,
      error: 'Ցուցադրություն ավելացնելիս սխալ է տեղի ունեցել',
    };
  }
}
