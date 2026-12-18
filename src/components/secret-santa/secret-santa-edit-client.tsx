'use client';

import { useMemo, useState } from 'react';
import { Gift, Plus, RefreshCw, Shuffle, Trash2 } from 'lucide-react';
import {
  reshuffleSecretSanta,
  saveSecretSantaPairs,
  shuffleSecretSantaFromNames,
} from '@/app/actions/secret-santa';
import { parseParticipantNames } from '@/lib/secret-santa-names';
import CleanSelect from '@/components/ui/clean-select';

type PairDraft = { giverName: string; receiverName: string };

interface SecretSantaEditClientProps {
  editToken: string;
  title: string;
  customerName: string;
  startTime: string;
  initialPairs: PairDraft[];
}

export default function SecretSantaEditClient({
  editToken,
  title,
  customerName,
  startTime,
  initialPairs,
}: SecretSantaEditClientProps) {
  const [pairs, setPairs] = useState<PairDraft[]>(initialPairs);
  const [namesText, setNamesText] = useState(
    initialPairs.map((p) => p.giverName).join('\n')
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dateLabel = new Date(startTime).toLocaleString('hy-AM', {
    day: '2-digit',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

  const nameOptions = useMemo(
    () => parseParticipantNames(namesText),
    [namesText]
  );
  const useSelects = nameOptions.length > 0;

  const handleShuffle = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await shuffleSecretSantaFromNames({
        editToken,
        namesText,
      });
      if (!result.success) {
        setError(result.error || 'Խառնել չհաջողվեց');
        return;
      }
      setPairs(
        result.event.pairs.map((p) => ({
          giverName: p.giverName,
          receiverName: p.receiverName,
        }))
      );
      setNamesText(result.event.pairs.map((p) => p.giverName).join('\n'));
      setMessage('Զույգերը խառնվեցին և պահվեցին');
    } finally {
      setSaving(false);
    }
  };

  const handleReshuffle = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await reshuffleSecretSanta({ editToken });
      if (!result.success) {
        setError(result.error || 'Վերախառնել չհաջողվեց');
        return;
      }
      setPairs(
        result.event.pairs.map((p) => ({
          giverName: p.giverName,
          receiverName: p.receiverName,
        }))
      );
      setNamesText(result.event.pairs.map((p) => p.giverName).join('\n'));
      setMessage('Զույգերը վերախառնվեցին');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await saveSecretSantaPairs({
        editToken,
        pairs,
      });
      if (!result.success) {
        setError(result.error || 'Պահել չհաջողվեց');
        return;
      }
      setPairs(
        result.event.pairs.map((p) => ({
          giverName: p.giverName,
          receiverName: p.receiverName,
        }))
      );
      setMessage('Պահված է');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0f1410] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-start gap-3">
          <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
            <Gift className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400/80">
              GoCinema · Secret Santa
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-white/55">
              {customerName} · {dateLabel}
            </p>
          </div>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-white/65">
          Գրեք մասնակիցների անունները և խառնեք։ Ամեն մեկը կստանա մեկին, բայց ոչ
          ինքն իրեն։ Կարող եք նաև ձեռքով խմբագրել զույգերը։
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}
        {message && (
          <div className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
            {message}
          </div>
        )}

        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-white/45">
          Անուններ
        </label>
        <textarea
          value={namesText}
          onChange={(e) => setNamesText(e.target.value)}
          rows={6}
          placeholder={'Արմեն\nԱննա\nԴավիթ\nՄարիամ'}
          className="mb-3 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none ring-emerald-400/40 placeholder:text-white/30 focus:ring-2"
        />

        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleShuffle()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#0b120e] hover:bg-emerald-400 disabled:opacity-50"
          >
            <Shuffle className="h-4 w-4" />
            Խառնել և պահել
          </button>
          <button
            type="button"
            disabled={saving || pairs.length < 2}
            onClick={() => void handleReshuffle()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            Վերախառնել
          </button>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white/80">
            Զույգեր ({pairs.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setPairs((prev) => [...prev, { giverName: '', receiverName: '' }])
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            Ավելացնել
          </button>
        </div>

        <div className="space-y-2">
          {pairs.map((pair, index) => {
            const giverOptions = nameOptions.includes(pair.giverName)
              ? nameOptions
              : pair.giverName
                ? [pair.giverName, ...nameOptions]
                : nameOptions;
            const receiverOptions = nameOptions.includes(pair.receiverName)
              ? nameOptions
              : pair.receiverName
                ? [pair.receiverName, ...nameOptions]
                : nameOptions;
            const fieldClass =
              'w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-emerald-400/50';

            return (
              <div
                key={index}
                className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2"
              >
                {useSelects ? (
                  <CleanSelect
                    tone="dark"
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
                <span className="text-white/35">→</span>
                {useSelects ? (
                  <CleanSelect
                    tone="dark"
                    value={pair.receiverName}
                    placeholder="Ում…"
                    options={receiverOptions.map((name) => ({
                      value: name,
                      label: name,
                    }))}
                    onChange={(next) =>
                      setPairs((prev) =>
                        prev.map((p, i) =>
                          i === index ? { ...p, receiverName: next } : p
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
                    setPairs((prev) => prev.filter((_, i) => i !== index))
                  }
                  className="rounded-lg p-2 text-red-300/80 hover:bg-red-500/10"
                  aria-label="Հեռացնել"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="mt-6 w-full rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#0f1410] hover:bg-emerald-50 disabled:opacity-50"
        >
          {saving ? 'Պահվում է…' : 'Պահել զույգերը'}
        </button>
      </div>
    </div>
  );
}
