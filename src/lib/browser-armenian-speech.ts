/** Բրաուզերի Web Speech API՝ ակնթարթային, առանց սերվերի։ */

export function canUseBrowserSpeech(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopBrowserSpeech() {
  if (!canUseBrowserSpeech()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

function scoreVoice(voice: SpeechSynthesisVoice): number {
  const lang = (voice.lang || '').toLowerCase();
  const name = (voice.name || '').toLowerCase();
  let score = 0;
  if (lang === 'hy-am' || lang === 'hy') score += 100;
  if (lang.startsWith('hy')) score += 80;
  if (/armenian|հայ/.test(name)) score += 60;
  // Fallback՝ ռուսերեն/անգլերեն ձայներ՝ գոնե ինչ-որ ձայն լինի
  if (lang.startsWith('ru')) score += 15;
  if (lang.startsWith('en')) score += 5;
  if (voice.localService) score += 8;
  if (/natural|neural|premium|online/.test(name)) score += 4;
  return score;
}

export function pickBestVoice(): SpeechSynthesisVoice | null {
  if (!canUseBrowserSpeech()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

/** Ձայները հաճախ ուշ են բեռնվում՝ սպասում ենք voiceschanged-ին։ */
export function whenVoicesReady(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  if (!canUseBrowserSpeech()) return Promise.resolve([]);

  const existing = window.speechSynthesis.getVoices();
  if (existing.length) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', finish);
      window.clearTimeout(timer);
      resolve(window.speechSynthesis.getVoices());
    };
    const timer = window.setTimeout(finish, timeoutMs);
    window.speechSynthesis.addEventListener('voiceschanged', finish);
    // Chrome-ում երբեմն պետք է «թակել»
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // ignore
    }
  });
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Chrome bug՝ cancel()-ից հետո անմիջապես speak()-ը հաճախ լուռ է մնում։
 * Պաուզա + resume օգնում է։
 */
export async function speakArmenianBrowser(
  text: string,
  options?: { rate?: number; pitch?: number }
): Promise<void> {
  if (!canUseBrowserSpeech()) {
    throw new Error('Browser speech unavailable');
  }

  const phrase = text.trim();
  if (!phrase) return;

  await whenVoicesReady();
  stopBrowserSpeech();
  // Կարևոր delay Chrome-ի համար
  await wait(120);

  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }

  const utterance = new SpeechSynthesisUtterance(phrase);
  utterance.rate = options?.rate ?? 0.9;
  utterance.pitch = options?.pitch ?? 1;
  utterance.volume = 1;

  const voice = pickBestVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang || 'hy-AM';
  } else {
    utterance.lang = 'hy-AM';
  }

  await new Promise<void>((resolve, reject) => {
    let finished = false;
    const finish = (fn: () => void) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(watchdog);
      fn();
    };

    // Եթե onend չի գալիս (հայտնի Chrome bug)՝ timeout
    const watchdog = window.setTimeout(() => {
      finish(() => resolve());
    }, Math.max(8000, phrase.length * 180));

    utterance.onend = () => finish(() => resolve());
    utterance.onerror = (event) => {
      if (event.error === 'interrupted' || event.error === 'canceled') {
        finish(() => resolve());
        return;
      }
      finish(() => reject(new Error(event.error || 'speech error')));
    };

    window.speechSynthesis.speak(utterance);

    // Երբեմն Chrome-ը paused է մնում speak-ից հետո
    window.setTimeout(() => {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, 40);
  });
}
