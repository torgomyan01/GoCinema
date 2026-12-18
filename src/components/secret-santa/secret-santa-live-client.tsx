'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

function pairKey(pair: Pair) {
  return `${pair.giverName.trim()}→${pair.receiverName.trim()}`;
}

async function fetchAnnounceUrl(
  slideToken: string,
  pair: Pair,
  cache: Map<string, string>
): Promise<string> {
  const key = pairKey(pair);
  const hit = cache.get(key);
  if (hit) return hit;

  const res = await fetch('/api/secret-santa/announce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      slideToken,
      giverName: pair.giverName,
      receiverName: pair.receiverName,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(detail || `Announce failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  cache.set(key, url);
  return url;
}

function SnowflakeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 2v20M4.9 6.5l14.2 11M4.9 17.5l14.2-11M7 12h10"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2.4l2.4 6.8h7.1l-5.7 4.2 2.2 6.8L12 16.2 6 20.2l2.2-6.8-5.7-4.2h7.1L12 2.4z" />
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
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [muted, setMuted] = useState(false);
  /** Մեկ սեղմում՝ HTML audio-ն թույլատրելու համար */
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const announceSeqRef = useRef(0);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const total = pairs.length;
  const current = pairs[index] ?? null;
  const progress = total > 0 ? ((index + 1) / total) * 100 : 0;

  const stopAnnounce = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }, []);

  const playAnnounce = useCallback(
    async (pair: Pair, opts?: { force?: boolean }) => {
      if (muted) return;
      if (!opts?.force && !audioUnlocked) return;
      const seq = ++announceSeqRef.current;
      stopAnnounce();
      try {
        setAudioError(null);
        const url = await fetchAnnounceUrl(
          slideToken,
          pair,
          audioCacheRef.current
        );
        if (seq !== announceSeqRef.current || muted) return;
        const audio = audioRef.current ?? new Audio();
        audioRef.current = audio;
        audio.volume = 1;
        audio.src = url;
        await audio.play();
      } catch (err) {
        if (seq !== announceSeqRef.current) return;
        const message =
          err instanceof Error ? err.message : 'Ձայնը չհաջողվեց նվագարկել';
        setAudioError(message);
      }
    },
    [audioUnlocked, muted, slideToken, stopAnnounce]
  );

  const prefetchAll = useCallback(async () => {
    for (const pair of pairs) {
      try {
        await fetchAnnounceUrl(slideToken, pair, audioCacheRef.current);
      } catch {
        // Անհատական ձախողումը չի կանգնեցնում մնացածը
      }
    }
  }, [pairs, slideToken]);

  const unlockAudio = useCallback(async () => {
    setAudioError(null);
    setAudioBusy(true);
    try {
      // Unlock HTML audio pipeline այս gesture-ով
      const audio = audioRef.current ?? new Audio();
      audioRef.current = audio;
      audio.volume = 1;
      // Կարճ silent data URI՝ autoplay policy-ն բացելու համար
      audio.src =
        'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
      try {
        await audio.play();
      } catch {
        // ignore warmup errors
      }
      audio.pause();

      setAudioUnlocked(true);
      if (current) {
        await playAnnounce(current, { force: true });
      }
      void prefetchAll();
    } finally {
      setAudioBusy(false);
    }
  }, [current, playAnnounce, prefetchAll]);

  const snow = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: `${(i * 7.3) % 100}%`,
        delay: `${(i % 14) * 0.45}s`,
        duration: `${7 + (i % 8) * 0.9}s`,
        size: `${0.7 + (i % 5) * 0.35}cqh`,
        drift: `${((i % 7) - 3) * 2.2}cqw`,
        opacity: 0.25 + (i % 5) * 0.1,
      })),
    []
  );

  const floaters = useMemo(
    () =>
      [
        {
          id: 'g1',
          kind: 'gift' as const,
          src: '/images/secret-santa/gift-cut-green.png',
          top: '16%',
          size: '11cqh',
          duration: '20s',
          delay: '0s',
          dir: 'ltr' as const,
        },
        {
          id: 'g2',
          kind: 'gift' as const,
          src: '/images/secret-santa/gift-cut-red.png',
          top: '66%',
          size: '9.5cqh',
          duration: '24s',
          delay: '3.5s',
          dir: 'rtl' as const,
        },
        {
          id: 'g3',
          kind: 'gift' as const,
          src: '/images/secret-santa/gift-cut-cream.png',
          top: '38%',
          size: '8.8cqh',
          duration: '28s',
          delay: '8s',
          dir: 'ltr' as const,
        },
        {
          id: 'g4',
          kind: 'gift' as const,
          src: '/images/secret-santa/gift-cut-green.png',
          top: '76%',
          size: '7.5cqh',
          duration: '22s',
          delay: '12s',
          dir: 'rtl' as const,
        },
        {
          id: 'g5',
          kind: 'gift' as const,
          src: '/images/secret-santa/gift-cut-red.png',
          top: '22%',
          size: '8cqh',
          duration: '26s',
          delay: '15s',
          dir: 'ltr' as const,
        },
        { id: 's1', kind: 'star' as const, top: '30%', size: '2.2cqh', duration: '20s', delay: '2s', dir: 'rtl' as const },
        { id: 's2', kind: 'star' as const, top: '56%', size: '1.8cqh', duration: '24s', delay: '7s', dir: 'ltr' as const },
        { id: 'f1', kind: 'flake' as const, top: '10%', size: '2.4cqh', duration: '16s', delay: '1s', dir: 'rtl' as const },
        { id: 'f2', kind: 'flake' as const, top: '82%', size: '2cqh', duration: '19s', delay: '5s', dir: 'ltr' as const },
      ],
    []
  );

  const applyIndex = useCallback(
    (next: number) => {
      const clamped = Math.min(Math.max(0, next), Math.max(0, total - 1));
      if (clamped === index) return;
      setDirection(clamped > index ? 1 : -1);
      setPhase('out');
      window.setTimeout(() => {
        setIndex(clamped);
        setPhase('in');
      }, 380);
    },
    [index, total]
  );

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

  // Ձայն՝ միայն unlock-ից հետո, սլայդ մտնելիս
  useEffect(() => {
    if (!audioUnlocked || muted || total <= 0 || phase !== 'in' || !current) {
      return;
    }
    const timer = window.setTimeout(() => {
      void playAnnounce(current);
    }, 500);
    return () => {
      window.clearTimeout(timer);
      // Մի՛ cancel-իր cleanup-ում՝ Strict Mode-ը կկտրի ձայնը
    };
  }, [audioUnlocked, current, index, muted, phase, playAnnounce, total]);

  useEffect(() => {
    if (phase === 'out') stopAnnounce();
  }, [phase, stopAnnounce]);

  useEffect(() => {
    if (muted) stopAnnounce();
  }, [muted, stopAnnounce]);

  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      stopAnnounce();
      for (const url of cache.values()) URL.revokeObjectURL(url);
      cache.clear();
    };
  }, [stopAnnounce]);

  if (total === 0) {
    return (
      <div className="ss-live-stage">
        <div className="ss-live-frame">
          <div className="ss-live-veil" aria-hidden />
          <div className="ss-live-empty">
            <p className="ss-live-eyebrow">GoCinema · Secret Santa</p>
            <h1>Զույգեր դեռ չկան</h1>
            <p>Լրացրեք ցանկը, հետո բացեք այս էկրանը պրոյեկտորով։</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ss-live-stage" role="presentation">
      {!audioUnlocked && !muted ? (
        <button
          type="button"
          className="ss-live-unlock"
          onClick={() => void unlockAudio()}
          disabled={audioBusy}
        >
          {audioBusy
            ? 'Ձայնը պատրաստվում է…'
            : 'Սեղմիր՝ ձայնը միացնելու համար'}
          {audioError ? (
            <span className="ss-live-unlock-error">{audioError}</span>
          ) : null}
        </button>
      ) : null}
      <div className="ss-live-frame" aria-live="polite">
        <div className="ss-live-aurora ss-live-aurora--a" aria-hidden />
        <div className="ss-live-aurora ss-live-aurora--b" aria-hidden />
        <div className="ss-live-aurora ss-live-aurora--c" aria-hidden />
        <div className="ss-live-veil" aria-hidden />

        <div className="ss-live-snow" aria-hidden>
          {snow.map((f) => (
            <span
              key={f.id}
              className="ss-live-flake"
              style={{
                left: f.left,
                width: f.size,
                height: f.size,
                opacity: f.opacity,
                animationDelay: f.delay,
                animationDuration: f.duration,
                ['--flake-drift' as string]: f.drift,
              }}
            />
          ))}
        </div>

        <div className="ss-live-floaters" aria-hidden>
          {floaters.map((item) => (
            <span
              key={item.id}
              className={`ss-live-floater ss-live-floater--${item.kind} ss-live-floater--${item.dir}`}
              style={{
                top: item.top,
                width: item.size,
                height: item.size,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              {item.kind === 'gift' && item.src ? (
                <img src={item.src} alt="" draggable={false} />
              ) : null}
              {item.kind === 'star' && <StarIcon />}
              {item.kind === 'flake' && <SnowflakeIcon />}
            </span>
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
            <div className="ss-live-brand-text">
              <p className="ss-live-eyebrow">Secret Santa</p>
              <h1 className="ss-live-event">{title}</h1>
            </div>
          </div>

          <div className="ss-live-progress-wrap">
            <button
              type="button"
              className={`ss-live-mute${muted ? ' is-muted' : ''}`}
              onClick={() => setMuted((v) => !v)}
              aria-pressed={muted}
              title={muted ? 'Ձայնը միացնել' : 'Ձայնը անջատել'}
            >
              {muted ? 'Ձայնը անջատված է' : 'Ձայնով'}
            </button>
            <p className="ss-live-count">
              <span className="ss-live-count-num">{index + 1}</span>
              <span className="ss-live-count-sep">/</span>
              <span>{total}</span>
            </p>
            <div className="ss-live-track" aria-hidden>
              <div
                className="ss-live-track-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </header>

        <div
          key={index}
          className={`ss-live-reveal is-${phase}`}
          data-dir={direction > 0 ? 'next' : 'prev'}
        >
          <div className="ss-live-person ss-live-person--giver">
            <p className="ss-live-role">նվեր է տալիս</p>
            <p className="ss-live-name">{current?.giverName}</p>
            <span className="ss-live-underline" aria-hidden />
          </div>

          <div className="ss-live-bridge" aria-hidden>
            <div className="ss-live-orb-wrap">
              <span className="ss-live-ring" />
              <span className="ss-live-ring ss-live-ring--delay" />
              <div className="ss-live-orb">
                <img
                  src="/images/secret-santa/gift-cut-green.png"
                  alt=""
                  className="ss-live-orb-gift"
                  draggable={false}
                />
              </div>
            </div>
            <div className="ss-live-ribbon" />
          </div>

          <div className="ss-live-person ss-live-person--receiver">
            <p className="ss-live-role">ստանում է</p>
            <p className="ss-live-name ss-live-name--gold">{current?.receiverName}</p>
            <span className="ss-live-underline ss-live-underline--gold" aria-hidden />
          </div>
        </div>

        <footer className="ss-live-foot" aria-hidden>
          <div className="ss-live-steps">
            {pairs.map((_, i) => (
              <span
                key={i}
                className={
                  i === index
                    ? 'is-active'
                    : i < index
                      ? 'is-done'
                      : undefined
                }
              />
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
