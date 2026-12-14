'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Wallet,
  X,
} from 'lucide-react';
import {
  exportBankIncomeExcel,
  exportBankIncomePdfHtml,
  getBankIncomeReport,
} from '@/app/actions/bank-income-report';
import type { BankIncomeReport } from '@/lib/bank-income-report';
import { formatDateKey } from '@/lib/format';
import PackageDatePicker from '@/components/admin/package-date-picker';

function formatAmd(value: number): string {
  return `${Math.round(value).toLocaleString('hy-AM')} ֏`;
}

function defaultRange(): { from: string; to: string } {
  const to = formatDateKey(new Date());
  const [y, m] = to.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1 - 11, 1));
  const from = start.toISOString().slice(0, 10);
  return { from, to };
}

function downloadBase64Excel(base64: string, filename: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function BankIncomeReportSection() {
  const initial = useMemo(() => defaultRange(), []);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [report, setReport] = useState<BankIncomeReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDays, setShowDays] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getBankIncomeReport({ from, to });
      if (!res.success || !res.data) {
        setError(res.error || 'Չհաջողվեց բեռնել');
        setReport(null);
        return;
      }
      setReport(res.data);
    } catch {
      setError('Չհաջողվեց բեռնել');
      setReport(null);
    } finally {
      setIsLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleExcel = async () => {
    setIsExportingExcel(true);
    setError(null);
    try {
      const res = await exportBankIncomeExcel({ from, to });
      if (!res.success || !res.base64 || !res.filename) {
        setError(res.error || 'Excel-ը չհաջողվեց');
        return;
      }
      downloadBase64Excel(res.base64, res.filename);
    } catch {
      setError('Excel-ը չհաջողվեց');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handlePdf = async () => {
    setIsExportingPdf(true);
    setError(null);
    try {
      const res = await exportBankIncomePdfHtml({ from, to });
      if (!res.success || !res.html) {
        setError(res.error || 'PDF-ը չհաջողվեց');
        return;
      }
      const win = window.open('', '_blank');
      if (!win) {
        setError('Թույլատրեք popup-ները՝ PDF տպելու համար');
        return;
      }
      win.document.open();
      win.document.write(res.html);
      win.document.close();
    } catch {
      setError('PDF-ը չհաջողվեց');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
      >
        <Wallet className="h-4 w-4" />
        Եկամուտ · բանկ
      </button>

      {open && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-white">
          {/* Header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-emerald-50 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="rounded-xl bg-emerald-600 p-2.5 text-white shadow-sm">
                <Wallet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-gray-900 sm:text-lg">
                  Եկամուտների հաշվետվություն · բանկ
                </h2>
                <p className="truncate text-xs text-gray-600 sm:text-sm">
                  Միայն եկամուտ՝ ՀԴՄ վաճառքներ և փաթեթներ · ծախսեր չեն ներառվում
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExcel()}
                disabled={isExportingExcel || isLoading || !report}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {isExportingExcel ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
                Excel
              </button>
              <button
                type="button"
                onClick={() => void handlePdf()}
                disabled={isExportingPdf || isLoading || !report}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
                PDF
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Փակել"
                className="rounded-xl p-2 text-gray-500 transition hover:bg-white hover:text-gray-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Սկսած
                  </label>
                  <PackageDatePicker value={from} onChange={setFrom} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Մինչև
                  </label>
                  <PackageDatePicker value={to} onChange={setTo} />
                </div>
                <button
                  type="button"
                  onClick={() => void load()}
                  disabled={isLoading}
                  className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Հաշվել
                </button>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              {isLoading && !report ? (
                <div className="flex items-center justify-center py-20 text-gray-500">
                  <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
                </div>
              ) : report ? (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      {
                        label: 'Ընդհանուր եկամուտ',
                        value: report.totals.total,
                      },
                      { label: 'Տոմսեր', value: report.totals.tickets },
                      { label: 'Ապրանքներ', value: report.totals.products },
                      { label: 'Փաթեթներ', value: report.totals.packages },
                      { label: 'Կանխիկ', value: report.totals.cash },
                      { label: 'Անկանխիկ', value: report.totals.card },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5"
                      >
                        <div className="text-[11px] font-medium text-gray-500">
                          {card.label}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-gray-900 sm:text-base">
                          {formatAmd(card.value)}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="min-w-full text-left text-sm">
                      <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Ամիս</th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Տոմսեր
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Ապրանքներ
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Փաթեթներ
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Կանխիկ
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Անկանխիկ
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold">
                            Ընդամենը
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {report.months.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="px-3 py-8 text-center text-gray-500"
                            >
                              Այս ժամանակահատվածում եկամուտ չկա
                            </td>
                          </tr>
                        ) : (
                          report.months.map((m) => (
                            <tr
                              key={m.monthKey}
                              className="hover:bg-emerald-50/40"
                            >
                              <td className="px-3 py-2.5 font-medium text-gray-900">
                                {m.label}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                                {formatAmd(m.tickets)}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                                {formatAmd(m.products)}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                                {formatAmd(m.packages)}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                                {formatAmd(m.cash)}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                                {formatAmd(m.card)}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-emerald-800">
                                {formatAmd(m.total)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {report.months.length > 0 && (
                        <tfoot className="bg-emerald-50/80 font-semibold">
                          <tr>
                            <td className="px-3 py-2.5">Ընդամենը</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {formatAmd(report.totals.tickets)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {formatAmd(report.totals.products)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {formatAmd(report.totals.packages)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {formatAmd(report.totals.cash)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {formatAmd(report.totals.card)}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-emerald-900">
                              {formatAmd(report.totals.total)}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowDays((v) => !v)}
                      className="text-sm font-medium text-emerald-700 hover:underline"
                    >
                      {showDays
                        ? 'Թաքցնել օրական մանրամասները'
                        : `Ցույց տալ օրական մանրամասները (${report.days.length} օր)`}
                    </button>
                    {showDays && (
                      <div className="mt-3 max-h-[50vh] overflow-auto rounded-xl border border-gray-200">
                        <table className="min-w-full text-left text-sm">
                          <thead className="sticky top-0 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                              <th className="px-3 py-2 font-semibold">
                                Ամսաթիվ
                              </th>
                              <th className="px-3 py-2 text-right font-semibold">
                                Տոմսեր
                              </th>
                              <th className="px-3 py-2 text-right font-semibold">
                                Ապրանքներ
                              </th>
                              <th className="px-3 py-2 text-right font-semibold">
                                Փաթեթներ
                              </th>
                              <th className="px-3 py-2 text-right font-semibold">
                                Ընդամենը
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {report.days.map((d) => (
                              <tr key={d.dateKey}>
                                <td className="px-3 py-1.5 tabular-nums text-gray-800">
                                  {d.dateKey}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums text-gray-700">
                                  {formatAmd(d.tickets)}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums text-gray-700">
                                  {formatAmd(d.products)}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums text-gray-700">
                                  {formatAmd(d.packages)}
                                </td>
                                <td className="px-3 py-1.5 text-right tabular-nums font-medium text-gray-900">
                                  {formatAmd(d.total)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
