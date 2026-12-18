'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  getSecretSantaSlideIndex,
  stepSecretSantaSlide,
} from '@/app/actions/secret-santa';
import './secret-santa-live.css';

interface Pair {
  giverName: string;
  receiverName: string;
}

interface SecretSantaRemoteClientProps {
  slideToken: string;
  title: string;
  pairs: Pair[];
  initialIndex: number;
}

export default function SecretSantaRemoteClient({
  slideToken,
  title,
  pairs,
  initialIndex,
}: SecretSantaRemoteClientProps) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, pairs.length - 1))
  );
  const [busy, setBusy] = useState(false);

  const total = pairs.length;
  const current = pairs[index] ?? null;

  const applyIndex = useCallback((next: number) => {
    setIndex(next);
  }, []);

  // Եթե մեկ այլ պուլտ էլ է սեղմում՝ համաժամեցնել
  useEffect(() => {
    if (total <= 0) return;
    let cancelled = false;
    const id = window.setInterval(async () => {
      const result = await getSecretSantaSlideIndex(slideToken);
      if (cancelled || !result.success) return;
      if (result.currentIndex !== index) applyIndex(result.currentIndex);
    }, 1200);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [applyIndex, index, slideToken, total]);

  const step = async (direction: 'next' | 'prev' | 'reset') => {
    if (busy || total <= 0) return;
    setBusy(true);
    try {
      const result = await stepSecretSantaSlide({ slideToken, direction });
      if (!result.success) return;
      applyIndex(result.currentIndex);
    } finally {
      setBusy(false);
    }
  };

  if (total === 0) {
    return (
      <div className="ss-remote">
        <div className="ss-remote-inner">
          <p className="ss-remote-kicker">Պուլտ · Secret Santa</p>
          <h1 className="ss-remote-title">Զույգեր դեռ չկան</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="ss-remote">
      <div className="ss-remote-inner">
        <div className="ss-remote-head">
          <p className="ss-remote-kicker">Պուլտ · Secret Santa</p>
          <h1 className="ss-remote-title">{title}</h1>
          <p className="ss-remote-sub">
            {index + 1}/{total}
          </p>
        </div>

        <div className="ss-remote-preview">
          <div>
            <p className="ss-remote-label">տալիս է</p>
            <p className="ss-remote-name">{current?.giverName}</p>
          </div>
          <div className="ss-remote-arrow" aria-hidden>
            →
          </div>
          <div>
            <p className="ss-remote-label">ստանում է</p>
            <p className="ss-remote-name is-gold">{current?.receiverName}</p>
          </div>
        </div>

        <div className="ss-remote-controls">
          <button
            type="button"
            disabled={busy}
            onClick={() => void step('prev')}
            className="ss-remote-btn"
          >
            <ChevronLeft className="h-8 w-8" />
            Նախորդ
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void step('next')}
            className="ss-remote-btn ss-remote-btn--primary"
          >
            Հաջորդ
            <ChevronRight className="h-8 w-8" />
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void step('reset')}
          className="ss-remote-reset"
        >
          <RotateCcw className="h-4 w-4" />
          Սկզբից
        </button>
      </div>
    </div>
  );
}
