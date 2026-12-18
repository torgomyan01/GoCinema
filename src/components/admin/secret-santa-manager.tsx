'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  getOrCreateSecretSantaForBooking,
  regenerateSecretSantaTokens,
  reshuffleSecretSanta,
  saveSecretSantaPairs,
  shuffleSecretSantaFromNames,
  updateSecretSantaTitle,
  type SecretSantaEventRow,
} from '@/app/actions/secret-santa';
import { parseParticipantNames } from '@/lib/secret-santa-names';
import CleanSelect from '@/components/ui/clean-select';

interface SecretSantaManagerProps {
  bookingId: number;
  open: boolean;
  onClose: () => void;
}

type PairDraft = { giverName: string; receiverName: string };

export default function SecretSantaManager({
  bookingId,
  open,
  onClose,
}: SecretSantaManagerProps) {
  const [event, setEvent] = useState<SecretSantaEventRow | null>(null);
  const [title, setTitle] = useState('Secret Santa');
  const [pairs, setPairs] = useState<PairDraft[]>([]);
  const [namesText, setNamesText] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'edit' | 'slide' | 'remote' | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      const result = await getOrCreateSecretSantaForBooking(bookingId);
      if (cancelled) return;
      if (!result.success) {
        setError(result.error || 'Սխալ');
        setLoading(false);
        return;
      }
      setEvent(result.event);
      setTitle(result.event.title);
      setPairs(
        result.event.pairs.map((p) => ({
          giverName: p.giverName,
          receiverName: p.receiverName,
        }))
      );
      setNamesText(result.event.pairs.map((p) => p.giverName).join('\n'));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, bookingId]);

  const origin = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin;
  }, []);

  const nameOptions = useMemo(
    () => parseParticipantNames(namesText),
    [namesText]
  );
  const useSelects = nameOptions.length > 0;

  const editUrl = event ? `${origin}/secret-santa/${event.editToken}` : '';
  const slideUrl = event
    ? `${origin}/secret-santa/live/${event.slideToken}`
    : '';
  const remoteUrl = event
    ? `${origin}/secret-santa/remote/${event.slideToken}`
    : '';

  const applyEvent = (next: SecretSantaEventRow) => {
    setEvent(next);
    setTitle(next.title);
    setPairs(
      next.pairs.map((p) => ({
        giverName: p.giverName,
        receiverName: p.receiverName,
      }))
    );
    setNamesText(next.pairs.map((p) => p.giverName).join('\n'));
  };

  const copyLink = async (kind: 'edit' | 'slide' | 'remote') => {
    const url =
      kind === 'edit' ? editUrl : kind === 'slide' ? slideUrl : remoteUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setError('Հղումը պատճենել չհաջողվեց');
    }
  };

  const handleSavePairs = async () => {
    if (!event) return;
    setSaving(true);
    setError(null);
    try {
      const result = await saveSecretSantaPairs({
        eventId: event.id,
        pairs,
      });
      if (!result.success) {
        setError(result.error || 'Պահել չհաջողվեց');
        return;
      }
      applyEvent(result.event);
    } finally {
      setSaving(false);
    }
  };

  const handleShuffleFromText = async () => {
    if (!event) return;
    setSaving(true);
    setError(null);
    try {
      const result = await shuffleSecretSantaFromNames({
        eventId: event.id,
        namesText,
      });
      if (!result.success) {
        setError(result.error || 'Խառնել չհաջողվեց');
        return;
      }
      applyEvent(result.event);
    } finally {
      setSaving(false);
    }
  };

  const handleReshuffle = async () => {
    if (!event) return;
    setSaving(true);
    setError(null);
    try {
      const result = await reshuffleSecretSanta({ eventId: event.id });
      if (!result.success) {
        setError(result.error || 'Վերախառնել չհաջողվեց');
        return;
      }
      applyEvent(result.event);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTitle = async () => {
    if (!event) return;
    setSaving(true);
    setError(null);
    try {
      const result = await updateSecretSantaTitle(event.id, title);
      if (!result.success) {
        setError(result.error || 'Վերնագիրը չպահվեց');
        return;
      }
      applyEvent(result.event);
    } finally {
      setSaving(false);
    }
  };

  const handleRegenTokens = async () => {
    if (!event) return;
    if (
      !window.confirm(
        'Նոր հղումներ գեներացնե՞լ։ Հին լինկերը այլևս չեն աշխատի։'
      )
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await regenerateSecretSantaTokens(event.id);
      if (!result.success) {
        setError(result.error || 'Սխալ');
        return;
      }
      applyEvent(result.event);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative z-10 flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
              <Gift className="h-5 w-5 text-emerald-600" />
              Secret Santa
            </h2>
            <p className="truncate text-xs text-gray-500">
              Պատվեր #{bookingId}
              {event ? ` · ${event.booking.customerName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
            aria-label="Փակել"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="py-16 text-center text-sm text-gray-500">
              Բեռնվում է…
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Վերնագիր
                </label>
                <div className="flex gap-2">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveTitle()}
                    className="shrink-0 rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    Պահել
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Լրացման հղում (պատվիրատու)
                  </p>
                  <p className="mb-2 break-all text-[11px] text-emerald-900/80">
                    {editUrl || '—'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink('edit')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      {copied === 'edit' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Պատճենել
                    </button>
                    {editUrl && (
                      <a
                        href={editUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Բացել
                      </a>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                    Պրոյեկտոր սլայդ (21:9)
                  </p>
                  <p className="mb-2 break-all text-[11px] text-amber-900/80">
                    {slideUrl || '—'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink('slide')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      {copied === 'slide' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Պատճենել
                    </button>
                    {slideUrl && (
                      <a
                        href={slideUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Բացել
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 sm:p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-sky-800">
                  Պուլտ · QR հեռախոսի համար
                </p>
                <p className="mb-3 text-[11px] text-sky-900/70">
                  Սքանավորեք հեռախոսով՝ Նախորդ/Հաջորդ կոճակներով կառավարելու
                  պրոյեկտորը
                </p>
                <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                  {remoteUrl ? (
                    <div className="rounded-xl border border-sky-200 bg-white p-3 shadow-sm">
                      <QRCodeSVG value={remoteUrl} size={148} level="M" />
                    </div>
                  ) : (
                    <div className="flex h-[148px] w-[148px] items-center justify-center rounded-xl border border-dashed border-sky-200 bg-white text-xs text-sky-400">
                      …
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="break-all text-[11px] text-sky-900/80">
                      {remoteUrl || '—'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void copyLink('remote')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
                      >
                        {copied === 'remote' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Պատճենել
                      </button>
                      {remoteUrl && (
                        <a
                          href={remoteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Բացել
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={saving || !event}
                onClick={() => void handleRegenTokens()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Նոր հղումներ գեներացնել
              </button>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Մասնակիցների անուններ (տողերով կամ ստորակետով)
                </label>
                <textarea
                  value={namesText}
                  onChange={(e) => setNamesText(e.target.value)}
                  rows={5}
                  placeholder={'Արմեն\nԱննա\nԴավիթ\nՄարիամ'}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleShuffleFromText()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Խառնել և պահել
                  </button>
                  <button
                    type="button"
                    disabled={saving || pairs.length < 2}
                    onClick={() => void handleReshuffle()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Վերախառնել
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-gray-900">
                    Զույգեր ({pairs.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setPairs((prev) => [
                        ...prev,
                        { giverName: '', receiverName: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ավելացնել
                  </button>
                </div>
                <div className="space-y-2">
                  {pairs.length === 0 && (
                    <p className="rounded-lg border border-dashed border-gray-200 px-3 py-6 text-center text-sm text-gray-400">
                      Դեռ զույգեր չկան
                    </p>
                  )}
                  {pairs.map((pair, index) => {
                    const giverOptions = nameOptions.includes(pair.giverName)
                      ? nameOptions
                      : pair.giverName
                        ? [pair.giverName, ...nameOptions]
                        : nameOptions;
                    const receiverOptions = nameOptions.includes(
                      pair.receiverName
                    )
                      ? nameOptions
                      : pair.receiverName
                        ? [pair.receiverName, ...nameOptions]
                        : nameOptions;
                    const fieldClass =
                      'rounded-xl border border-gray-200 bg-white px-2.5 py-2.5 text-sm outline-none focus:border-emerald-500';

                    return (
                      <div
                        key={index}
                        className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2"
                      >
                        {useSelects ? (
                          <CleanSelect
                            tone="light"
                            value={pair.giverName}
                            placeholder="Ումից…"
                            options={giverOptions.map((name) => ({
                              value: name,
                              label: name,
                            }))}
                            onChange={(next) =>
                              setPairs((prev) =>
                                prev.map((p, i) =>
                                  i === index ? { ...p, giverName: next } : p
                                )
                              )
                            }
                          />
                        ) : (
                          <input
                            value={pair.giverName}
                            onChange={(e) =>
                              setPairs((prev) =>
                                prev.map((p, i) =>
                                  i === index
                                    ? { ...p, giverName: e.target.value }
                                    : p
                                )
                              )
                            }
                            placeholder="Ումից"
                            className={fieldClass}
                          />
                        )}
                        <span className="text-xs font-semibold text-gray-400">
                          →
                        </span>
                        {useSelects ? (
                          <CleanSelect
                            tone="light"
                            value={pair.receiverName}
                            placeholder="Ում…"
                            options={receiverOptions.map((name) => ({
                              value: name,
                              label: name,
                            }))}
                            onChange={(next) =>
                              setPairs((prev) =>
                                prev.map((p, i) =>
                                  i === index
                                    ? { ...p, receiverName: next }
                                    : p
                                )
                              )
                            }
                          />
                        ) : (
                          <input
                            value={pair.receiverName}
                            onChange={(e) =>
                              setPairs((prev) =>
                                prev.map((p, i) =>
                                  i === index
                                    ? { ...p, receiverName: e.target.value }
                                    : p
                                )
                              )
                            }
                            placeholder="Ում"
                            className={fieldClass}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPairs((prev) =>
                              prev.filter((_, i) => i !== index)
                            )
                          }
                          className="rounded-md p-2 text-red-500 hover:bg-red-50"
                          aria-label="Հեռացնել"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Փակել
          </button>
          <button
            type="button"
            disabled={saving || loading || !event}
            onClick={() => void handleSavePairs()}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? 'Պահվում է…' : 'Պահել զույգերը'}
          </button>
        </div>
      </div>
    </div>
  );
}
