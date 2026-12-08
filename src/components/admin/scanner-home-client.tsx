'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Film,
  Phone,
  QrCode,
  Search,
  Ticket,
  User,
  X,
} from 'lucide-react';
import QRScanner from './qr-scanner';
import { findReservations } from '@/app/actions/scanner';
import {
  closeScannerSession,
  listOpenScannerSessions,
  openScannerSession,
  type ScannerSessionListItem,
} from '@/app/actions/scanner-sessions';

interface ReservationSearchTicket {
  id: number;
  status: string;
  seatLabel: string;
  movieTitle: string | null;
  startTime: string | Date | null;
}

interface ReservationSearchResult {
  orderId: number;
  qrCode: string;
  userName: string | null;
  userPhone: string | null;
  isBlocked: boolean;
  movieTitle: string | null;
  startTime: string | Date | null;
  seatCount: number;
  reservedCount: number;
  paidCount: number;
  usedCount: number;
  totalAmount: number;
  status: string;
  tickets: ReservationSearchTicket[];
}

interface ScannerHomeClientProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    role: string;
  };
  initialSessions: ScannerSessionListItem[];
}

function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const d = phone.replace(/\D/g, '');
  if (d.length === 9) return `${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5)}`;
  if (d.length === 11 && d.startsWith('374')) {
    return `0${d.slice(3, 5)} ${d.slice(5, 7)} ${d.slice(7)}`;
  }
  return phone;
}

function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 9);
  if (digits.length <= 3) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5)}`;
}

function formatTimeAgo(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (mins < 1) return 'հիմա';
  if (mins < 60) return `${mins} րոպե առաջ`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ժ առաջ`;
  return d.toLocaleString('hy-AM', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusBadge(status: string) {
  const map: Record<string, { label: string; color: string }> = {
    reserved: { label: 'Ամրագրված', color: 'bg-yellow-100 text-yellow-800' },
    awaiting_payment: {
      label: 'Սպասում է վճարման',
      color: 'bg-orange-100 text-orange-800',
    },
    paid: { label: 'Վճարված', color: 'bg-green-100 text-green-800' },
    used: { label: 'Մուտք գործած', color: 'bg-blue-100 text-blue-800' },
    cancelled: { label: 'Չեղարկված', color: 'bg-red-100 text-red-800' },
  };
  return map[status] || { label: status, color: 'bg-gray-100 text-gray-700' };
}

export default function ScannerHomeClient({
  initialSessions,
}: ScannerHomeClientProps) {
  const router = useRouter();
  const [sessions, setSessions] =
    useState<ScannerSessionListItem[]>(initialSessions);
  const [isOpening, setIsOpening] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ReservationSearchResult[]>(
    []
  );
  const [searchError, setSearchError] = useState<string | null>(null);

  const refreshSessions = useCallback(async () => {
    const result = await listOpenScannerSessions();
    if (result.success) {
      setSessions(result.sessions);
    }
  }, []);

  useEffect(() => {
    setSessions(initialSessions);
  }, [initialSessions]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void refreshSessions();
    }, 20000);
    return () => window.clearInterval(id);
  }, [refreshSessions]);

  const openFromQr = async (qrData: string) => {
    if (isOpening) return;
    setIsOpening(true);
    setScanError(null);
    try {
      const result = await openScannerSession(qrData);
      if (!result.success) {
        setScanError(result.error || 'Սխալ');
        return;
      }
      router.push(`/admin/scanner/serve/${result.sessionId}`);
    } catch (err) {
      console.error(err);
      setScanError('Սեսիան բացելիս սխալ է տեղի ունեցել');
    } finally {
      setIsOpening(false);
    }
  };

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);
    try {
      const result = await findReservations(q);
      if (result.success) {
        setSearchResults(result.results as ReservationSearchResult[]);
        if (result.results.length === 0) {
          setSearchError('Պատվերներ չեն գտնվել');
        }
      } else {
        setSearchError(result.error || 'Որոնելիս սխալ է տեղի ունեցել');
      }
    } catch {
      setSearchError('Որոնելիս սխալ է տեղի ունեցել');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchQueryChange = (value: string) => {
    const digits = value.replace(/\D/g, '');
    const looksLikePhone =
      /^[\d\s+()-]*$/.test(value) && digits.length > 0 && digits.length <= 9;
    setSearchQuery(looksLikePhone ? formatPhoneInput(value) : value);
  };

  const handleCloseSession = async (sessionId: number) => {
    if (!window.confirm('Փակե՞լ այս սպասարկման պատուհանը։')) return;
    setClosingId(sessionId);
    try {
      const result = await closeScannerSession(sessionId);
      if (result.success) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      }
    } finally {
      setClosingId(null);
    }
  };

  return (
    <div className="p-3 sm:p-6">
      <div className="mb-4 sm:mb-6">
        <h1 className="mb-1 flex items-center gap-2 text-xl font-bold text-gray-900 sm:mb-2 sm:gap-3 sm:text-3xl">
          <div className="rounded-lg bg-purple-100 p-2">
            <QrCode className="h-5 w-5 text-purple-600 sm:h-6 sm:w-6" />
          </div>
          <span className="truncate">Հաճախորդի մուտք</span>
        </h1>
        <p className="text-sm text-gray-600 sm:text-base">
          Սկանավորեք կամ որոնեք՝ սպասարկման պատուհան բացելու համար
        </p>
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] lg:gap-6">
        <div className="rounded-xl bg-white p-4 shadow-lg sm:p-6">
          <h2 className="mb-3 text-lg font-bold text-gray-900 sm:mb-4 sm:text-xl">
            QR Կոդ Սկանավորում
          </h2>

          <QRScanner
            onScanSuccess={(qrData) => void openFromQr(qrData)}
            onError={(err) => setScanError(err)}
          />

          <div className="mt-5 border-t border-gray-100 pt-5">
            <p className="mb-2 text-sm font-semibold text-gray-700">
              Պատվերների որոնում (առանց QR)
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  inputMode="tel"
                  autoComplete="tel"
                  value={searchQuery}
                  onChange={(e) => handleSearchQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSearch();
                  }}
                  placeholder="0XX XXX XXX, անուն կամ #պատվեր"
                  className="w-full rounded-xl border border-gray-300 py-3 pl-9 pr-3 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleSearch()}
                disabled={isSearching || !searchQuery.trim() || isOpening}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-purple-600 px-5 text-sm font-medium text-white transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:py-2.5"
              >
                {isSearching ? '...' : 'Որոնել'}
              </button>
            </div>

            {searchError && (
              <p className="mt-2 text-sm text-gray-500">{searchError}</p>
            )}

            {searchResults.length > 0 && (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
                {searchResults.map((r) => (
                  <button
                    key={r.orderId}
                    type="button"
                    disabled={isOpening}
                    onClick={() => void openFromQr(r.qrCode)}
                    className="w-full rounded-lg border border-gray-200 p-3 text-left transition-colors hover:border-purple-400 hover:bg-purple-50 disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-900">
                        Պատվեր #{r.orderId}
                      </span>
                      <span className="shrink-0 text-sm font-bold text-green-600">
                        {r.totalAmount.toLocaleString('hy-AM')} ֏
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-gray-600">
                      {r.userName || 'Անանուն'}
                      {r.userPhone ? ` • ${formatPhone(r.userPhone)}` : ''}
                      {r.isBlocked && (
                        <span className="ml-1 font-medium text-red-600">
                          (արգելափակված)
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-gray-500">
                      {r.movieTitle || 'ֆիլմ'}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {r.tickets.map((ticket) => {
                        const badge = statusBadge(ticket.status);
                        return (
                          <span
                            key={ticket.id}
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge.color}`}
                          >
                            {ticket.seatLabel
                              ? `Աթոռ ${ticket.seatLabel}`
                              : `Տոմս #${ticket.id}`}
                            <span className="opacity-80">•</span>
                            {badge.label}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {(isOpening || scanError) && (
            <div className="mt-4">
              {isOpening && (
                <div className="text-center">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-purple-600" />
                  <p className="mt-2 text-gray-600">Բացվում է սպասարկումը...</p>
                </div>
              )}
              {scanError && (
                <div className="mt-2 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <p className="text-red-700">{scanError}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white p-4 shadow-lg sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-gray-900 sm:text-xl">
              Բաց սպասարկումներ
            </h2>
            <span className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-semibold text-purple-700">
              {sessions.length}
            </span>
          </div>
          <p className="mb-4 text-sm text-gray-500">
            Հետ գնալուց հետո պատուհանները մնում են այստեղ՝ մինչև փակելը։ Պահվում
            են բազայում։
          </p>

          {sessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-10 text-center text-sm text-gray-500">
              Բաց սպասարկում չկա
            </div>
          ) : (
            <div className="max-h-[70vh] space-y-2 overflow-y-auto">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="rounded-xl border border-gray-200 bg-gray-50/80 p-3 transition hover:border-purple-300 hover:bg-purple-50/40"
                >
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/admin/scanner/serve/${session.id}`)
                    }
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-semibold text-gray-900">
                          <User className="h-4 w-4 shrink-0 text-purple-600" />
                          {session.customerName?.trim() ||
                            (session.orderId
                              ? `Պատվեր #${session.orderId}`
                              : `Սեսիա #${session.id}`)}
                        </p>
                        {session.customerPhone && (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-600">
                            <Phone className="h-3 w-3" />
                            {formatPhone(session.customerPhone)}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-purple-500" />
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-gray-500">
                      {session.movieTitle && (
                        <p className="flex items-center gap-1 truncate">
                          <Film className="h-3 w-3 shrink-0" />
                          {session.movieTitle}
                        </p>
                      )}
                      {session.seatSummary && (
                        <p className="flex items-center gap-1 truncate">
                          <Ticket className="h-3 w-3 shrink-0" />
                          {session.seatSummary}
                        </p>
                      )}
                      <p className="flex items-center gap-1">
                        <Clock className="h-3 w-3 shrink-0" />
                        {formatTimeAgo(session.lastSeenAt)}
                        {session.openedByName
                          ? ` · ${session.openedByName}`
                          : ''}
                      </p>
                    </div>
                  </button>
                  <div className="mt-2 flex justify-end border-t border-gray-200/80 pt-2">
                    <button
                      type="button"
                      disabled={closingId === session.id}
                      onClick={() => void handleCloseSession(session.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Փակել
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
