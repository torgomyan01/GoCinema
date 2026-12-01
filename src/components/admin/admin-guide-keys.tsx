'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  createContentAgentKey,
  listContentAgentKeys,
  revokeContentAgentKey,
  type ContentAgentKeyRow,
} from '@/app/actions/content-agent-keys';

function formatWhen(iso: string | null): string {
  if (!iso) return 'դեռ չի օգտագործվել';
  return new Date(iso).toLocaleString('hy-AM', {
    timeZone: 'Asia/Yerevan',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminGuideKeys() {
  const [keys, setKeys] = useState<ContentAgentKeyRow[]>([]);
  const [name, setName] = useState('');
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  async function reload() {
    const result = await listContentAgentKeys();
    if (!result.success) {
      setError(result.error);
      setKeys([]);
      return;
    }
    setError(null);
    setKeys(result.keys);
  }

  useEffect(() => {
    void reload().finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-3 rounded-xl border border-sky-100 bg-sky-50/60 p-3">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          setSaving(true);
          setError(null);
          void createContentAgentKey(name)
            .then((result) => {
              if (!result.success) {
                setError(result.error);
                return;
              }
              setFreshKey(result.key);
              setName('');
              setKeys((prev) => [result.row, ...prev.filter((item) => item.id !== result.row.id)]);
            })
            .catch(() => setError('Բանալի ստեղծել չհաջողվեց'))
            .finally(() => setSaving(false));
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Անուն, օրինակ՝ Instagram ագենտ"
          maxLength={80}
          className="h-10 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none ring-sky-200 focus:border-sky-300 focus:ring-2"
        />
        <button
          type="submit"
          disabled={saving}
          className="h-10 shrink-0 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
        >
          {saving ? 'Ստեղծվում է…' : 'Ստեղծել բանալի'}
        </button>
      </form>

      {freshKey && (
        <div className="rounded-lg border border-emerald-200 bg-white p-3">
          <p className="text-xs leading-5 text-emerald-800">
            Պատճենիր հիմա։ Այս բանալին ամբողջությամբ այլևս չի երևա։
          </p>
          <div className="mt-2 flex items-start gap-2">
            <code className="min-w-0 flex-1 break-all text-xs text-gray-900">{freshKey}</code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(freshKey).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                });
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Պատճենվեց' : 'Պատճենել'}
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-gray-500">Բանալիները բեռնվում են…</p>
      ) : keys.length === 0 ? (
        <p className="text-sm text-gray-600">Դեռ բանալի չկա։</p>
      ) : (
        <ul className="divide-y divide-sky-100 overflow-hidden rounded-lg border border-sky-100 bg-white">
          {keys.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{item.name}</p>
                <p className="truncate text-xs text-gray-500">
                  {item.keyPrefix}… · {formatWhen(item.createdAt)}
                  {item.lastUsedAt ? ` · վերջինը ${formatWhen(item.lastUsedAt)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Անջատե՞լ «${item.name}» բանալին։`)) return;
                  void revokeContentAgentKey(item.id).then((result) => {
                    if (!result.success) {
                      setError(result.error);
                      return;
                    }
                    setKeys((prev) => prev.filter((row) => row.id !== item.id));
                    setFreshKey(null);
                  });
                }}
                className="shrink-0 text-xs font-medium text-red-600 hover:text-red-700"
              >
                Անջատել
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
