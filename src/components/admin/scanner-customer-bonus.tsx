'use client';

import { Gift, User } from 'lucide-react';
import { TIER_LABELS_HY, formatPoints } from '@/lib/bonus-labels';
import { formatPrice } from '@/lib/format';

export type ScannerCustomerUser = {
  id?: number | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  bonusPoints?: number | null;
  bonusTier?: string | null;
};

interface ScannerCustomerBonusProps {
  user: ScannerCustomerUser | null | undefined;
  /** Եթե տրված է՝ ցույց է տալիս վճարից բոնուս հանելու դաշտը */
  payableTotal?: number;
  bonusToUse?: number;
  onBonusToUseChange?: (points: number) => void;
  disabled?: boolean;
  /** Միայն բոնուսի օգտագործման դաշտը (վճարման բլոկում) */
  spendOnly?: boolean;
}

export default function ScannerCustomerBonus({
  user,
  payableTotal,
  bonusToUse = 0,
  onBonusToUseChange,
  disabled = false,
  spendOnly = false,
}: ScannerCustomerBonusProps) {
  if (!user?.id) return null;

  const points = Math.max(0, Math.round(Number(user.bonusPoints) || 0));
  const tierLabel = user.bonusTier
    ? TIER_LABELS_HY[user.bonusTier] || user.bonusTier
    : null;
  const canSpend =
    typeof payableTotal === 'number' &&
    payableTotal > 0 &&
    points > 0 &&
    typeof onBonusToUseChange === 'function';
  const maxSpend = canSpend ? Math.min(points, Math.round(payableTotal)) : 0;
  const applied = Math.min(Math.max(0, Math.round(bonusToUse)), maxSpend);

  const spendBlock = canSpend ? (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wide text-violet-500">
          Օգտագործել բոնուս
        </label>
        <button
          type="button"
          disabled={disabled || maxSpend <= 0}
          onClick={() => onBonusToUseChange?.(maxSpend)}
          className="text-xs font-semibold text-violet-700 hover:underline disabled:opacity-40"
        >
          Ամբողջը ({formatPrice(maxSpend)} ֏)
        </button>
      </div>
      <div className="relative">
        <input
          type="number"
          min={0}
          max={maxSpend}
          step={1}
          disabled={disabled || maxSpend <= 0}
          value={applied || ''}
          onChange={(e) => {
            const raw = e.target.value === '' ? 0 : Number(e.target.value);
            if (!Number.isFinite(raw)) return;
            onBonusToUseChange?.(
              Math.min(maxSpend, Math.max(0, Math.round(raw)))
            );
          }}
          placeholder="0"
          className="w-full rounded-lg border border-violet-300 bg-white px-3 py-2.5 text-sm font-bold text-gray-900 outline-none ring-violet-200 focus:border-violet-500 focus:ring-2 disabled:bg-gray-50"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-violet-400">
          միավոր / ֏
        </span>
      </div>
      {applied > 0 && (
        <p className="text-sm font-medium text-violet-800">
          Վճարվող՝ {formatPrice(Math.max(0, (payableTotal || 0) - applied))} ֏
          <span className="font-normal text-violet-600">
            {' '}
            (զեղչ −{formatPrice(applied)} ֏)
          </span>
        </p>
      )}
    </div>
  ) : null;

  if (spendOnly) {
    if (!spendBlock) return null;
    return (
      <div className="space-y-2 rounded-xl border border-violet-200 bg-white p-3">
        {spendBlock}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/70 p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700">
          <User className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-500">
            Հաճախորդ
          </p>
          <p className="truncate text-base font-bold text-gray-900">
            {user.name?.trim() || `Օգտատեր #${user.id}`}
          </p>
          {user.phone && (
            <p className="mt-0.5 text-sm text-gray-600">{user.phone}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-100 bg-white px-3 py-2.5">
        <Gift className="h-4 w-4 shrink-0 text-violet-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-violet-900">
            {formatPoints(points)}
            {tierLabel ? ` · ${tierLabel}` : ''}
          </p>
          <p className="text-[11px] text-violet-600">
            1 միավոր = 1 ֏ · կարելի է հանել վճարից
          </p>
        </div>
      </div>
    </div>
  );
}
