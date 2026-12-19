'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSecretSantaSlideIndex } from '@/app/actions/secret-santa';
import {
  canUseBrowserSpeech,
  speakArmenianBrowser,
  stopBrowserSpeech,
} from '@/lib/browser-armenian-speech';
import { isLikelyMp3 } from '@/lib/mp3-audio';
import { buildSecretSantaAnnouncePhrase } from '@/lib/secret-santa-announce';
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
  initialStarted: boolean;
}

const BG_MUSIC_SRC = '/audio/secret-santa-bg.mp3';
const BG_VOLUME = 0.16;
const BG_DUCK_VOLUME = 0.06;

function pairKey(pair: Pair) {
  return `${pair.giverName.trim()}→${pair.receiverName.trim()}`;
}

async function fetchAnnounceBuffer(
  slideToken: string,
  pair: Pair,
  cache: Map<string, ArrayBuffer>
): Promise<ArrayBuffer> {
  const key = pairKey(pair);
  const hit = cache.get(key);
  if (hit) return hit.slice(0);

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
  const buffer = await res.arrayBuffer();
  if (!isLikelyMp3(buffer)) {
    throw new Error('Announce returned non-audio');
  }
  cache.set(key, buffer);
  return buffer.slice(0);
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
  initialStarted,
}: SecretSantaLiveClientProps) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, pairs.length - 1))
  );
  const [started, setStarted] = useState(initialStarted);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const announceSeqRef = useRef(0);
  const announceCacheRef = useRef<Map<string, ArrayBuffer>>(new Map());
  const voiceBufferRef = useRef<Map<string, AudioBuffer>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicBufferRef = useRef<AudioBuffer | null>(null);
  const musicSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const voiceSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioUnlockedRef = useRef(false);
  const startingRef = useRef(false);

  const total = pairs.length;
  const current = pairs[index] ?? null;
  const progress = total > 0 ? ((index + 1) / total) * 100 : 0;

  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    return audioCtxRef.current;
  }, []);

  const setMusicVolume = useCallback((volume: number) => {
    const gain = musicGainRef.current;
    const ctx = audioCtxRef.current;
    if (!gain || !ctx) return;
    gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
  }, []);

  const stopAnnounce = useCallback(() => {
    const source = voiceSourceRef.current;
    voiceSourceRef.current = null;
    if (source) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    setMusicVolume(BG_VOLUME);
    stopBrowserSpeech();
  }, [setMusicVolume]);

  const loadMusicBuffer = useCallback(async (ctx: AudioContext) => {
    if (musicBufferRef.current) return musicBufferRef.current;
    const res = await fetch(BG_MUSIC_SRC);
    if (!res.ok) {
      throw new Error('Ֆոնային երաժշտությունը չբեռնվեց');
    }
    const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
    musicBufferRef.current = decoded;
    return decoded;
  }, []);

  const startMusic = useCallback(
    (ctx: AudioContext, buffer: AudioBuffer) => {
      if (musicSourceRef.current) return;
      const gain = musicGainRef.current ?? ctx.createGain();
      gain.gain.value = BG_VOLUME;
      gain.connect(ctx.destination);
      musicGainRef.current = gain;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start();
      musicSourceRef.current = source;
    },
    []
  );

  const decodeVoice = useCallback(
    async (ctx: AudioContext, pair: Pair) => {
      const key = pairKey(pair);
      const cached = voiceBufferRef.current.get(key);
      if (cached) return cached;
      const raw = await fetchAnnounceBuffer(
        slideToken,
        pair,
        announceCacheRef.current
      );
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      voiceBufferRef.current.set(key, decoded);
      return decoded;
    },
    [slideToken]
  );

  const playAnnounce = useCallback(
    async (pair: Pair) => {
      if (!audioUnlockedRef.current) return;
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state !== 'running') return;
      const seq = ++announceSeqRef.current;
      stopAnnounce();
      try {
        setAudioError(null);
        const buffer = await decodeVoice(ctx, pair);
        if (seq !== announceSeqRef.current || !audioUnlockedRef.current) return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        gain.gain.value = 1;
        source.buffer = buffer;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.onended = () => {
          if (voiceSourceRef.current === source) {
            voiceSourceRef.current = null;
            setMusicVolume(BG_VOLUME);
            document.documentElement.dataset.ssVoice = 'ended';
          }
        };
        setMusicVolume(BG_DUCK_VOLUME);
        source.start();
        voiceSourceRef.current = source;
        document.documentElement.dataset.ssVoice = 'playing';
      } catch (err) {
        if (seq !== announceSeqRef.current) return;
        console.error('[Secret Santa voice]', err);
        const phrase = buildSecretSantaAnnouncePhrase(
          pair.giverName,
          pair.receiverName
        );
        if (canUseBrowserSpeech() && phrase) {
          try {
            setMusicVolume(BG_DUCK_VOLUME);
            document.documentElement.dataset.ssVoice = 'playing';
            await speakArmenianBrowser(phrase);
            if (seq !== announceSeqRef.current) return;
            setMusicVolume(BG_VOLUME);
            document.documentElement.dataset.ssVoice = 'ended';
            setAudioError(null);
            return;
          } catch (fallbackErr) {
            console.error('[Secret Santa voice fallback]', fallbackErr);
          }
        }
        setMusicVolume(BG_VOLUME);
        const message =
          err instanceof Error ? err.message : 'Ձայնը չհաջողվեց նվագարկել';
        setAudioError(message);
      }
    },
    [decodeVoice, setMusicVolume, stopAnnounce]
  );

  const prefetchAll = useCallback(async () => {
    const ctx = audioCtxRef.current;
    for (const pair of pairs) {
      try {
        if (ctx) {
          await decodeVoice(ctx, pair);
        } else {
          await fetchAnnounceBuffer(
            slideToken,
            pair,
            announceCacheRef.current
          );
        }
      } catch {
        // Անհատական ձախողումը չի կանգնեցնում մնացածը
      }
    }
  }, [decodeVoice, pairs, slideToken]);

  const startShowAudio = useCallback(async () => {
    if (startingRef.current || audioUnlockedRef.current) return;
    startingRef.current = true;
    setAudioBusy(true);
    setAudioError(null);
    try {
      const ctx = getAudioContext();
      if (ctx.state !== 'running') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') {
        throw new Error('suspended');
      }
      const music = await loadMusicBuffer(ctx);
      startMusic(ctx, music);
      audioUnlockedRef.current = true;
      setAudioUnlocked(true);
      document.documentElement.dataset.ssAudio = 'on';
      void prefetchAll();
    } catch (err) {
      audioUnlockedRef.current = false;
      setAudioUnlocked(false);
      document.documentElement.dataset.ssAudio = 'off';
      const name = err instanceof Error ? err.name : '';
      const message = err instanceof Error ? err.message : '';
      const blocked = message === 'suspended' || name === 'NotAllowedError';
      if (!blocked) {
        console.error('[Secret Santa audio]', err);
        setAudioError(
          err instanceof Error ? err.message : 'Ձայնը չհաջողվեց միացնել'
        );
      }
    } finally {
      startingRef.current = false;
      setAudioBusy(false);
    }
  }, [
    getAudioContext,
    loadMusicBuffer,
    prefetchAll,
    startMusic,
  ]);

  const unlockAudio = useCallback(() => {
    void startShowAudio();
  }, [startShowAudio]);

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
      if (result.started !== started) {
        setStarted(result.started);
        if (!result.started) {
          stopAnnounce();
          setIndex(0);
          setPhase('in');
          return;
        }
      }
      if (result.started && result.currentIndex !== index) {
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
  }, [applyIndex, index, slideToken, started, stopAnnounce, total]);

  useEffect(() => {
    audioUnlockedRef.current = audioUnlocked;
  }, [audioUnlocked]);

  useEffect(() => {
    void prefetchAll();
  }, [prefetchAll]);

  // Եթե բրաուզերը ձայնը թույլ է տալիս՝ միացնել առանց սեղմման
  useEffect(() => {
    void startShowAudio();
  }, [startShowAudio]);

  useEffect(() => {
    if (audioUnlocked) return;
    const unlock = () => {
      void startShowAudio();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [audioUnlocked, startShowAudio]);

  // Ձայնը պարտադիր է՝ ամեն սլայդ մտնելիս
  useEffect(() => {
    if (!started || !audioUnlocked || total <= 0 || phase !== 'in' || !current) {
      return;
    }
    const timer = window.setTimeout(() => {
      void playAnnounce(current);
    }, 420);
    return () => {
      window.clearTimeout(timer);
    };
  }, [audioUnlocked, current, index, phase, playAnnounce, started, total]);

  useEffect(() => {
    if (phase === 'out') stopAnnounce();
  }, [phase, stopAnnounce]);

  useEffect(() => {
    return () => {
      stopAnnounce();
      try {
        musicSourceRef.current?.stop();
      } catch {
        // ignore
      }
      musicSourceRef.current = null;
      void audioCtxRef.current?.close();
      audioCtxRef.current = null;
      delete document.documentElement.dataset.ssAudio;
      delete document.documentElement.dataset.ssVoice;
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
      {!audioUnlocked ? (
        <button
          type="button"
          className="ss-live-unlock"
          onClick={unlockAudio}
          disabled={audioBusy}
        >
          {audioBusy
            ? 'Ձայնը միանում է…'
            : 'Սեղմիր՝ ձայնը միացնելու համար'}
          {audioError ? (
            <span className="ss-live-unlock-error">{audioError}</span>
          ) : null}
        </button>
      ) : null}
      {audioUnlocked && audioError ? (
        <p className="ss-live-audio-error">{audioError}</p>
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
            {started ? (
              <>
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
              </>
            ) : (
              <p className="ss-live-wait-label">Սպասում</p>
            )}
          </div>
        </header>

        {!started ? (
          <div className="ss-live-intro">
            <div className="ss-live-intro-orb" aria-hidden>
              <span className="ss-live-ring" />
              <span className="ss-live-ring ss-live-ring--delay" />
              <img
                src="/images/secret-santa/gift-cut-green.png"
                alt=""
                draggable={false}
              />
            </div>
            <p className="ss-live-intro-kicker">Secret Santa</p>
            <h2 className="ss-live-intro-title">{title}</h2>
            <p className="ss-live-intro-copy">Խաղը դեռ չի սկսվել</p>
          </div>
        ) : (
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
        )}

        {started ? (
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
        ) : null}
      </div>
    </div>
  );
}
