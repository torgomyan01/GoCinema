'use server';

import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/require-auth';
import { hashAgentKey } from '@/lib/agent-api-auth';

const MAX_ACTIVE_KEYS = 10;

export type ContentAgentKeyRow = {
  id: number;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

function generateAgentKey(): string {
  return `gc_${randomBytes(24).toString('base64url')}`;
}

export async function listContentAgentKeys(): Promise<
  | { success: true; keys: ContentAgentKeyRow[] }
  | { success: false; error: string }
> {
  if (!(await requireAdmin())) {
    return { success: false, error: 'Մուտքն արգելված է' };
  }

  try {
    const rows = await prisma.contentAgentKey.findMany({
      where: { revokedAt: null },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    return {
      success: true,
      keys: rows.map((row) => ({
        id: row.id,
        name: row.name,
        keyPrefix: row.keyPrefix,
        createdAt: row.createdAt.toISOString(),
        lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
      })),
    };
  } catch (error) {
    console.error('[List Content Agent Keys] Error:', error);
    return { success: false, error: 'Բանալիները բեռնել չհաջողվեց' };
  }
}

export async function createContentAgentKey(
  name: string
): Promise<
  | { success: true; key: string; row: ContentAgentKeyRow }
  | { success: false; error: string }
> {
  if (!(await requireAdmin())) {
    return { success: false, error: 'Մուտքն արգելված է' };
  }

  const label = name.trim();
  if (!label) return { success: false, error: 'Գրիր բանալու անունը' };
  if (label.length > 80) {
    return { success: false, error: 'Անունը չափազանց երկար է' };
  }

  try {
    const active = await prisma.contentAgentKey.count({
      where: { revokedAt: null },
    });
    if (active >= MAX_ACTIVE_KEYS) {
      return {
        success: false,
        error: `Ակտիվ բանալիները կարող են լինել առավելագույնը ${MAX_ACTIVE_KEYS}`,
      };
    }

    const key = generateAgentKey();
    const row = await prisma.contentAgentKey.create({
      data: {
        name: label,
        keyPrefix: key.slice(0, 11),
        keyHash: hashAgentKey(key),
      },
      select: { id: true, name: true, keyPrefix: true, createdAt: true },
    });

    return {
      success: true,
      key,
      row: {
        id: row.id,
        name: row.name,
        keyPrefix: row.keyPrefix,
        createdAt: row.createdAt.toISOString(),
        lastUsedAt: null,
      },
    };
  } catch (error) {
    console.error('[Create Content Agent Key] Error:', error);
    return { success: false, error: 'Բանալի ստեղծել չհաջողվեց' };
  }
}

export async function revokeContentAgentKey(
  id: number
): Promise<{ success: true } | { success: false; error: string }> {
  if (!(await requireAdmin())) {
    return { success: false, error: 'Մուտքն արգելված է' };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: 'Բանալին չի գտնվել' };
  }

  try {
    const existing = await prisma.contentAgentKey.findFirst({
      where: { id, revokedAt: null },
      select: { id: true },
    });
    if (!existing) return { success: false, error: 'Բանալին չի գտնվել' };

    await prisma.contentAgentKey.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  } catch (error) {
    console.error('[Revoke Content Agent Key] Error:', error);
    return { success: false, error: 'Բանալին անջատել չհաջողվեց' };
  }
}
