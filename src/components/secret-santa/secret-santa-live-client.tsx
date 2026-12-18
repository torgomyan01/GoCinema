'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSecretSantaSlideIndex } from '@/app/actions/secret-santa';
import './secret-santa-live.css';

interface Pair {
  giverName: string;
  receiverName: string;
}

interface SecretSantaLiveClientProps {
  slideToken: string;
  title: string;
  pairs: Pair[];
  initialIndex: number;
}

function GiftSealIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M3 8h18v4H3V8Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8v13" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 8c-1.8-2.8-4.8-2.4-4.8-.4C7.2 9.6 9.4 10.4 12 8Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M12 8c1.8-2.8 4.8-2.4 4.8-.4C16.8 9.6 14.6 10.4 12 8Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export default function SecretSantaLiveClient({
  slideToken,
  title,
  pairs,
  initialIndex,
}: SecretSantaLiveClientProps) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, pairs.length - 1))
  );
  const [entered, setEntered] = useState(true);

  const total = pairs.length;
  const current = pairs[index] ?? null;

  const particles = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: `${4 + ((i * 17) % 92)}%`,
        delay: `${(i % 9) * 0.7}s`,
        duration: `${7 + (i % 5)}s`,
        size: `${0.25 + (i % 3) * 0.12}cqh`,
      })),
    []
  );

  const applyIndex = useCallback((next: number) => {
    setEntered(false);
    window.setTimeout(() => {
      setIndex(next);
      setEntered(true);
    }, 160);
  }, []);

  useEffect(() => {
    if (total <= 0) return;
    let cancelled = false;

    const tick = async () => {
      const result = await getSecretSantaSlideIndex(slideToken);
      if (cancelled || !result.success) return;
      if (result.currentIndex !== index) {
        applyIndex(result.currentIndex);
      }
    };

    const id = window.setInterval(() => {
      void tick();
    }, 900);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [applyIndex, index, slideToken, total]);

  if (total === 0) {
    return (
      <div className="ss-live-stage">
        <div className="ss-live-frame">
          <div className="ss-live-empty">
            <p className="ss-live-kicker">Secret Santa</p>
            <h1>Զույգեր դեռ չկան</h1>
            <p>Լրացրեք ցանկը, հետո բացեք այս էկրանը պրոյեկտորով։</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ss-live-stage" role="presentation">
      <div className="ss-live-frame" aria-live="polite">
        <div className="ss-live-glow ss-live-glow--a" aria-hidden />
        <div className="ss-live-glow ss-live-glow--b" aria-hidden />
        <div className="ss-live-glow ss-live-glow--c" aria-hidden />

        <div className="ss-live-particles" aria-hidden>
          {particles.map((p) => (
            <span
              key={p.id}
              className="ss-live-particle"
              style={{
                left: p.left,
                width: p.size,
                height: p.size,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </div>

        <header className="ss-live-top">
          <div className="ss-live-brand">
            <img
              src="/images/gocinema-go-logo.png"
              alt=""
              className="ss-live-logo"
              width={72}
              height={80}
            />
            <div>
              <p className="ss-live-kicker">Secret Santa</p>
              <h1 className="ss-live-title">{title}</h1>
            </div>
          </div>
          <div className="ss-live-meta">
            <span>
              {index + 1} / {total}
            </span>
          </div>
        </header>

        <div className={`ss-live-pair ${entered ? 'is-in' : 'is-out'}`}>
          <div className="ss-live-side ss-live-side--left">
            <p className="ss-live-label">նվեր է տալիս</p>
            <p className="ss-live-giver">{current?.giverName}</p>
          </div>

          <div className="ss-live-center" aria-hidden>
            <div className="ss-live-seal">
              <GiftSealIcon />
            </div>
            <div className="ss-live-connector" />
          </div>

          <div className="ss-live-side ss-live-side--right">
            <p className="ss-live-label">ստանում է</p>
            <p className="ss-live-receiver">{current?.receiverName}</p>
          </div>
        </div>

        <footer className="ss-live-foot">
          <div className="ss-live-dots" aria-hidden>
            {pairs.map((_, i) => (
              <span key={i} className={i === index ? 'is-active' : undefined} />
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
