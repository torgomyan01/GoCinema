import { rewriteForArmenianSpeech } from '@/lib/armenian-speech';

const VOWEL_END = /(?:ու|[աեէիոօևյ])$/u;

function stripTrailingArticle(name: string): string {
  return name.trim().replace(/[ըն]$/u, '');
}

/** Անուն + որոշիչ հոդ՝ Անդրանիկը / Ալան */
export function armenianDefinite(name: string): string {
  const base = stripTrailingArticle(name);
  if (!base) return name.trim();
  if (VOWEL_END.test(base)) return `${base}ն`;
  return `${base}ը`;
}

/** Ստացողի տրական՝ Պողոսին / Ալային */
export function armenianDative(name: string): string {
  const base = name.trim().replace(/ին$/u, '');
  if (!base) return name.trim();
  if (VOWEL_END.test(base)) return `${base}յին`;
  return `${base}ին`;
}

/** Օր.՝ «Անդրանիկը նվիրում է Պողոսին» */
export function buildSecretSantaAnnouncePhrase(
  giverName: string,
  receiverName: string
): string {
  const giver = armenianDefinite(giverName);
  const receiver = armenianDative(receiverName);
  return rewriteForArmenianSpeech(`${giver} նվիրում է ${receiver}`);
}
