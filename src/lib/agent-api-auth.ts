import { createHash, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { rateLimitConsume } from '@/lib/rate-limit';

export function hashAgentKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function bearerToken(request: Request): string {
  const auth = request.headers.get('authorization') || '';
  const match = auth.match(/^Bearer\s+(\S+)\s*$/i);
  return match?.[1]?.trim() || '';
}

function tokensMatch(actual: string, expected: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function tooMany(bucket: string): NextResponse | null {
  const limit = rateLimitConsume(bucket, 60, 60_000);
  if (limit.ok) return null;
  return NextResponse.json(
    { success: false, error: 'Too many requests' },
    {
      status: 429,
      headers: { 'Retry-After': String(limit.retryAfterSec) },
    }
  );
}

/**
 * Authorization: Bearer <բանալի>
 * Բանալին կամ ադմինից ստեղծվածն է, կամ .env-ի CONTENT_AGENT_API_KEY-ը։
 * Վերադարձնում է NextResponse, եթե մերժված է, հակառակ դեպքում null։
 */
export async function authorizeContentAgent(
  request: Request
): Promise<NextResponse | null> {
  const token = bearerToken(request);
  if (!token) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const envSecret = (process.env.CONTENT_AGENT_API_KEY || '').trim();
  if (envSecret && tokensMatch(token, envSecret)) {
    return tooMany('content-agent:env');
  }

  const keyHash = hashAgentKey(token);
  try {
    const row = await prisma.contentAgentKey.findUnique({
      where: { keyHash },
      select: { id: true, revokedAt: true, lastUsedAt: true },
    });

    if (row && !row.revokedAt) {
      const stale =
        !row.lastUsedAt ||
        Date.now() - row.lastUsedAt.getTime() > 5 * 60 * 1000;
      if (stale) {
        await prisma.contentAgentKey.update({
          where: { id: row.id },
          data: { lastUsedAt: new Date() },
        });
      }
      return tooMany(`content-agent:${keyHash.slice(0, 12)}`);
    }

    if (!envSecret) {
      const active = await prisma.contentAgentKey.count({
        where: { revokedAt: null },
      });
      if (active === 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'API բանալի չկա. ստեղծիր ադմինի Հրահանգներ էջից',
          },
          { status: 503 }
        );
      }
    }
  } catch (error) {
    console.error('[Content Agent Auth] Error:', error);
    if (!envSecret) {
      return NextResponse.json(
        { success: false, error: 'API բանալիների ստուգումը չհաջողվեց' },
        { status: 503 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: 'Unauthorized' },
    { status: 401 }
  );
}
