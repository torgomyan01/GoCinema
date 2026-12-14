'use server';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isAdminRole } from '@/lib/roles';
import { prisma } from '@/lib/prisma';
import { formatDateKey } from '@/lib/format';
import {
  bankIncomePrintHtml,
  buildBankIncomeReport,
  type BankIncomeReport,
} from '@/lib/bank-income-report';
import * as XLSX from 'xlsx';

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdminRole(user.role)) return null;
  return user;
}

function parseDayKey(value: string): string | null {
  const m = String(value ?? '')
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function dayBoundsYerevan(fromKey: string, toKey: string): {
  from: Date;
  to: Date;
} {
  return {
    from: new Date(`${fromKey}T00:00:00+04:00`),
    to: new Date(`${toKey}T23:59:59.999+04:00`),
  };
}

function splitFiscalAmount(row: {
  total: number;
  ticketId: number | null;
  orderId: number | null;
  requestPayload: unknown;
}): { tickets: number; products: number } {
  const total = Number(row.total) || 0;
  const payload =
    row.requestPayload && typeof row.requestPayload === 'object'
      ? (row.requestPayload as Record<string, unknown>)
      : null;
  const raw = payload?.items ?? payload?.lines;
  if (Array.isArray(raw) && raw.length > 0) {
    let tickets = 0;
    let products = 0;
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const it = item as Record<string, unknown>;
      const qty = Number(it.qty);
      const lineQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
      const line = (Number(it.price) || 0) * lineQty;
      const code = String(it.productCode ?? '')
        .trim()
        .toUpperCase();
      const name = String(it.productName ?? it.name ?? '');
      const isTicket =
        it.isTicket === true ||
        code === 'TICKET' ||
        Number(it.dep) === 1 ||
        name.startsWith('Տոմս');
      if (isTicket) tickets += line;
      else products += line;
    }
    return {
      tickets: Math.round(tickets * 100) / 100,
      products: Math.round(products * 100) / 100,
    };
  }
  if (row.ticketId != null) {
    return { tickets: Math.round(total * 100) / 100, products: 0 };
  }
  return { tickets: 0, products: Math.round(total * 100) / 100 };
}

function isDbUnreachable(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'P1001'
  );
}

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isDbUnreachable(error) || i === attempts - 1) throw error;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastError;
}

async function computeReport(
  fromKey: string,
  toKey: string
): Promise<BankIncomeReport> {
  const { from, to } = dayBoundsYerevan(fromKey, toKey);

  // Հերթական հարցումներ + retry՝ տեղական MySQL-ի կարճ ընդհատումների դեպքում
  const receipts = await withDbRetry(() =>
    prisma.fiscalReceipt.findMany({
      where: {
        status: 'printed',
        OR: [
          { createdAt: { gte: from, lte: to } },
          { fiscalTime: { gte: from, lte: to } },
        ],
      },
      select: {
        operation: true,
        paymentMethod: true,
        total: true,
        ticketId: true,
        orderId: true,
        createdAt: true,
        fiscalTime: true,
        requestPayload: true,
      },
    })
  );
  const packages = await withDbRetry(() =>
    prisma.packageBooking.findMany({
      where: {
        status: { in: ['confirmed', 'pending'] },
        startTime: { gte: from, lte: to },
        price: { gt: 0 },
      },
      select: { startTime: true, price: true },
    })
  );

  const fiscal = receipts
    .map((r) => {
      const printedAt = r.fiscalTime ?? r.createdAt;
      const key = formatDateKey(printedAt);
      if (key < fromKey || key > toKey) return null;
      const split = splitFiscalAmount(r);
      return {
        printedAt,
        operation: r.operation,
        paymentMethod: r.paymentMethod,
        tickets: split.tickets,
        products: split.products,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r != null);

  return buildBankIncomeReport({
    fromKey,
    toKey,
    fiscal,
    packages: packages.map((p) => ({
      at: p.startTime,
      amount: Number(p.price) || 0,
    })),
  });
}

export async function getBankIncomeReport(params: {
  from: string;
  to: string;
}): Promise<{
  success: boolean;
  error: string | null;
  data: BankIncomeReport | null;
}> {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Մուտքն արգելված է', data: null };
  }

  let fromKey = parseDayKey(params.from);
  let toKey = parseDayKey(params.to);
  if (!fromKey || !toKey) {
    return { success: false, error: 'Ամսաթվերը սխալ են', data: null };
  }
  if (fromKey > toKey) {
    const tmp = fromKey;
    fromKey = toKey;
    toKey = tmp;
  }

  try {
    const data = await computeReport(fromKey, toKey);
    return { success: true, error: null, data };
  } catch (err) {
    console.error('[getBankIncomeReport]', err);
    return {
      success: false,
      error: isDbUnreachable(err)
        ? 'Տվյալների բազան ժամանակավորապես անհասանելի է (127.0.0.1:3306)։ Ստուգեք MySQL-ը և նորից փորձեք։'
        : 'Հաշվետվությունը չհաջողվեց կազմել',
      data: null,
    };
  }
}

function bankIncomeExcelBase64(report: BankIncomeReport): {
  base64: string;
  filename: string;
} {
  const wb = XLSX.utils.book_new();
  const summaryRows = [
    ['GoCinema — Եկամուտների հաշվետվություն (բանկ)'],
    [`Ժամանակահատված՝ ${report.from} — ${report.to}`],
    [`Ստեղծված՝ ${new Date(report.generatedAt).toLocaleString('hy-AM')}`],
    [],
    [
      'Ամիս',
      'Տոմսեր (֏)',
      'Ապրանքներ (֏)',
      'Փաթեթներ (֏)',
      'Կանխիկ (֏)',
      'Անկանխիկ (֏)',
      'Ընդամենը (֏)',
      'Վաճառքների քանակ',
      'Վերադարձների քանակ',
      'Օրեր եկամտով',
    ],
    ...report.months.map((m) => [
      m.label,
      Math.round(m.tickets),
      Math.round(m.products),
      Math.round(m.packages),
      Math.round(m.cash),
      Math.round(m.card),
      Math.round(m.total),
      m.salesCount,
      m.returnsCount,
      m.daysWithIncome,
    ]),
    [],
    [
      'ԸՆԴԱՄԵՆԸ',
      Math.round(report.totals.tickets),
      Math.round(report.totals.products),
      Math.round(report.totals.packages),
      Math.round(report.totals.cash),
      Math.round(report.totals.card),
      Math.round(report.totals.total),
      report.totals.salesCount,
      report.totals.returnsCount,
      '',
    ],
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(summaryRows),
    'Ամսական'
  );
  const dailyRows = [
    [
      'Ամսաթիվ',
      'Տոմսեր (֏)',
      'Ապրանքներ (֏)',
      'Փաթեթներ (֏)',
      'Կանխիկ (֏)',
      'Անկանխիկ (֏)',
      'Ընդամենը (֏)',
      'Վաճառք',
      'Վերադարձ',
    ],
    ...report.days.map((d) => [
      d.dateKey,
      Math.round(d.tickets),
      Math.round(d.products),
      Math.round(d.packages),
      Math.round(d.cash),
      Math.round(d.card),
      Math.round(d.total),
      d.salesCount,
      d.returnsCount,
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(dailyRows),
    'Օրական'
  );
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return {
    base64: buffer.toString('base64'),
    filename: `gocinema-income-${report.from}_${report.to}.xlsx`,
  };
}

export async function exportBankIncomeExcel(params: {
  from: string;
  to: string;
}): Promise<{
  success: boolean;
  error: string | null;
  base64: string | null;
  filename: string | null;
}> {
  const res = await getBankIncomeReport(params);
  if (!res.success || !res.data) {
    return {
      success: false,
      error: res.error,
      base64: null,
      filename: null,
    };
  }
  const file = bankIncomeExcelBase64(res.data);
  return {
    success: true,
    error: null,
    base64: file.base64,
    filename: file.filename,
  };
}

export async function exportBankIncomePdfHtml(params: {
  from: string;
  to: string;
}): Promise<{
  success: boolean;
  error: string | null;
  html: string | null;
}> {
  const res = await getBankIncomeReport(params);
  if (!res.success || !res.data) {
    return { success: false, error: res.error, html: null };
  }
  return {
    success: true,
    error: null,
    html: bankIncomePrintHtml(res.data),
  };
}
