import { randomBytes } from 'crypto';
import { parseParticipantNames } from '@/lib/secret-santa-names';

export function createSecretSantaToken(): string {
  return randomBytes(18).toString('base64url');
}

/** Մաքրում և դեդուպլիկացնում է անունների ցանկը */
export function normalizeParticipantNames(raw: string[]): string[] {
  return parseParticipantNames(raw.join('\n'));
}

export type SecretSantaPairDraft = {
  giverName: string;
  receiverName: string;
  sortOrder: number;
};

/**
 * Derangement՝ ոչ ոք ինքն իրեն չի ստանում։
 * 2+ մասնակից է պահանջվում։
 */
export function shuffleSecretSantaPairs(
  names: string[]
): SecretSantaPairDraft[] | null {
  const participants = normalizeParticipantNames(names);
  if (participants.length < 2) return null;

  const n = participants.length;
  const receivers = [...participants];

  // Fisher–Yates + retry մինչև derangement
  for (let attempt = 0; attempt < 40; attempt++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [receivers[i], receivers[j]] = [receivers[j], receivers[i]];
    }
    const ok = receivers.every((r, i) => r !== participants[i]);
    if (ok) {
      return participants.map((giver, i) => ({
        giverName: giver,
        receiverName: receivers[i]!,
        sortOrder: i,
      }));
    }
  }

  // Fallback՝ cyclic shift
  return participants.map((giver, i) => ({
    giverName: giver,
    receiverName: participants[(i + 1) % n]!,
    sortOrder: i,
  }));
}

export function parseNamesFromText(text: string): string[] {
  return parseParticipantNames(text);
}
