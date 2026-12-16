'use client';

import { useEffect, useId, useState, useTransition } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Loader2,
  Phone,
  PhoneCall,
  Users,
  CalendarDays,
  X,
  Clock3,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { packages } from '@/data/packages';
import {
  requestPackageCallback,
  type CallWindow,
  type PackageLeadPackageId,
} from '@/app/actions/package-leads';

const CALL_WINDOWS: Array<{ id: CallWindow; label: string; hint: string }> = [
  { id: 'any', label: 'Ցանկացած', hint: 'Երբ հարմար է' },
  { id: 'morning', label: 'Առավոտ', hint: '10–13' },
  { id: 'afternoon', label: 'Ցերեկ', hint: '13–18' },
  { id: 'evening', label: 'Երեկո', hint: '18–22' },
];

type PackageCallbackFormProps = {
  open: boolean;
  onClose: () => void;
  initialPackageId?: PackageLeadPackageId;
};

const emptyForm = {
  name: '',
  phone: '',
  packageId: 'birthday' as PackageLeadPackageId,
  preferredDate: '',
  guests: '',
  callWindow: 'any' as CallWindow,
  note: '',
};

export default function PackageCallbackForm({
  open,
  onClose,
  initialPackageId = 'birthday',
}: PackageCallbackFormProps) {
  const titleId = useId();
  const { data: session } = useSession();
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDone(false);
    setForm({
      ...emptyForm,
      packageId: initialPackageId,
      name: session?.user?.name || '',
      phone: (session?.user as { phone?: string | null } | undefined)?.phone || '',
    });
  }, [open, initialPackageId, session]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, isPending]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await requestPackageCallback({
        name: form.name,
        phone: form.phone,
        packageId: form.packageId,
        preferredDate: form.preferredDate,
        guests: form.guests,
        callWindow: form.callWindow,
        note: form.note,
        userId: session?.user
          ? Number.parseInt(String((session.user as { id?: string }).id), 10) ||
            null
          : null,
      });
      if (!result.success) {
        setError(result.error || 'Սխալ է տեղի ունեցել');
        return;
      }
      setDone(true);
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
          <motion.button
            type="button"
            aria-label="Փակել"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            onClick={() => !isPending && onClose()}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 36, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            {/* Header */}
            <div className="relative overflow-hidden border-b border-slate-100 bg-linear-to-br from-slate-900 via-slate-800 to-slate-900 px-5 pb-5 pt-5 text-white sm:px-6">
              <div
                className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-red-500/20 blur-2xl"
                aria-hidden
              />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                    <PhoneCall className="h-5 w-5 text-red-300" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
                      GoCinema Packages
                    </p>
                    <h2
                      id={titleId}
                      className="mt-0.5 text-xl font-bold tracking-tight"
                    >
                      Պատվիրել զանգ
                    </h2>
                    <p className="mt-1 max-w-sm text-sm leading-relaxed text-white/70">
                      Թողեք համարը՝ մեր թիմը կզանգի և կհամաձայնեցնի օրը, ժամը և
                      փաթեթը։
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isPending}
                  aria-label="Փակել"
                  className="rounded-xl p-2 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {done ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-lg font-bold text-slate-900">
                    Հայտը ընդունված է
                  </p>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
                    Շուտով կզանգենք{' '}
                    <span className="font-semibold text-slate-900">
                      {form.phone}
                    </span>{' '}
                    համարին։ Սովորաբար պատասխանում ենք աշխատանքային ժամերին՝
                    մի քանի ժամվա ընթացքում։
                  </p>
                </div>
                <div className="mt-2 flex w-full max-w-xs flex-col gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Պատրաստ է
                  </button>
                  <a
                    href="tel:+37477769668"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Phone className="h-4 w-4" />
                    Զանգել հիմա · +374 77 769 668
                  </a>
                </div>
              </div>
            ) : (
              <form
                onSubmit={submit}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                  {/* Package */}
                  <fieldset>
                    <legend className="mb-2.5 text-sm font-semibold text-slate-900">
                      Փաթեթ
                    </legend>
                    <div className="grid grid-cols-1 gap-2">
                      {packages.map((pkg) => {
                        const active = form.packageId === pkg.id;
                        const Icon = pkg.icon;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                packageId: pkg.id as PackageLeadPackageId,
                              }))
                            }
                            className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
                              active
                                ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                                active
                                  ? 'bg-white/15'
                                  : `bg-linear-to-br ${pkg.gradient} text-white`
                              }`}
                            >
                              <Icon className="h-4.5 w-4.5 h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold leading-tight">
                                {pkg.title}
                              </span>
                              <span
                                className={`block text-xs ${
                                  active ? 'text-white/65' : 'text-slate-500'
                                }`}
                              >
                                {pkg.subtitle}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        aria-pressed={form.packageId === 'other'}
                        onClick={() =>
                          setForm((f) => ({ ...f, packageId: 'other' }))
                        }
                        className={`rounded-2xl border px-3.5 py-3 text-left text-sm font-semibold transition ${
                          form.packageId === 'other'
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-dashed border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Այլ / դեռ չեմ որոշել
                      </button>
                    </div>
                  </fieldset>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-sm font-semibold text-slate-900">
                        Անուն <span className="text-red-500">*</span>
                      </span>
                      <input
                        required
                        autoComplete="name"
                        value={form.name}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, name: e.target.value }))
                        }
                        placeholder="Ձեր անունը"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-slate-900/10 transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4"
                      />
                    </label>

                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-sm font-semibold text-slate-900">
                        Հեռախոս <span className="text-red-500">*</span>
                      </span>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          required
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          value={form.phone}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, phone: e.target.value }))
                          }
                          placeholder="+374 XX XXX XXX"
                          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none ring-slate-900/10 transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                        Նախընտրելի օր
                      </span>
                      <input
                        type="date"
                        value={form.preferredDate}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            preferredDate: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-slate-900/10 transition focus:border-slate-400 focus:ring-4"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        Հյուրեր
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={42}
                        value={form.guests}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, guests: e.target.value }))
                        }
                        placeholder="օր. 12"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-slate-900/10 transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4"
                      />
                    </label>
                  </div>

                  <fieldset>
                    <legend className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                      Երբ հարմար է զանգել
                    </legend>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {CALL_WINDOWS.map((w) => {
                        const active = form.callWindow === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setForm((f) => ({ ...f, callWindow: w.id }))
                            }
                            className={`rounded-xl border px-2 py-2.5 text-center transition ${
                              active
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span className="block text-xs font-semibold">
                              {w.label}
                            </span>
                            <span
                              className={`block text-[10px] ${
                                active ? 'text-white/60' : 'text-slate-400'
                              }`}
                            >
                              {w.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-slate-900">
                      Նշում{' '}
                      <span className="font-normal text-slate-400">
                        (ոչ պարտադիր)
                      </span>
                    </span>
                    <textarea
                      rows={3}
                      value={form.note}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, note: e.target.value }))
                      }
                      placeholder="Օր. ծննդյան տոն, կորպորատիվ շնորհանդես, ֆիլմի նախընտրություն…"
                      className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none ring-slate-900/10 transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4"
                    />
                  </label>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                    >
                      {error}
                    </p>
                  )}
                </div>

                <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-red-600 to-rose-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-600/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Ուղարկվում է…
                      </>
                    ) : (
                      <>
                        <PhoneCall className="h-4 w-4" />
                        Ուղարկել հայտը
                      </>
                    )}
                  </button>
                  <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-500">
                    Սեղմելով՝ համաձայնում եք, որ GoCinema-ն կապ հաստատի ձեզ հետ
                    այս հայտի շուրջ։
                  </p>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
