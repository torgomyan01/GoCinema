'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Film,
  MonitorPlay,
  Volume2,
  Armchair,
  Popcorn,
  Clock,
  Users,
  Phone,
  PhoneCall,
  CheckCircle2,
  CalendarHeart,
  Package,
} from 'lucide-react';
import Link from 'next/link';
import { SITE_URL } from '@/utils/consts';
import { packages } from '@/data/packages';
import HallGallery from '@/components/packages/hall-gallery';
import PackageCallbackForm from '@/components/packages/package-callback-form';
import type { PackageLeadPackageId } from '@/app/actions/package-leads';

const amenities = [
  {
    icon: MonitorPlay,
    title: '8K պրոյեկտոր',
    text: 'Հստակ ու վառ պատկեր մեծ էկրանին',
  },
  {
    icon: Volume2,
    title: 'Հզոր ձայն',
    text: 'Կինոդահլիճին հատուկ ձայնային միջավայր',
  },
  {
    icon: Armchair,
    title: 'Հարմարավետ դահլիճ',
    text: 'Ճիշտ տեսանելիությամբ նստատեղեր',
  },
  {
    icon: Popcorn,
    title: 'Կինոբար',
    text: 'Խորտիկներ ու ըմպելիքներ ձեր միջոցառմանը',
  },
];

const steps = [
  {
    icon: PhoneCall,
    title: 'Պատվիրեք զանգ',
    text: 'Թողեք համարը կայքում՝ կամ զանգահարեք։ Մենք կապ ենք հաստատում նույն օրը։',
  },
  {
    icon: CalendarHeart,
    title: 'Համաձայնեցրեք օրն ու ֆիլմը',
    text: 'Ընտրում ենք ազատ ժամը, ֆիլմը կամ տեսանյութը և լրացուցիչ ծառայությունները։',
  },
  {
    icon: Package,
    title: 'Վայելեք միջոցառումը',
    text: 'Մենք պատրաստում ենք դահլիճը, դուք վայելում եք ձեր հատուկ օրը։',
  },
];

export default function PackagesPageClient() {
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] =
    useState<PackageLeadPackageId>('birthday');

  const openCallback = (packageId: PackageLeadPackageId = 'other') => {
    setSelectedPackage(packageId);
    setCallbackOpen(true);
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-white pt-24 pb-20">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-4 flex items-center justify-center"
          >
            <div className="rounded-2xl bg-linear-to-br from-slate-800 to-slate-950 p-4 shadow-lg ring-1 ring-white/10">
              <Package className="h-12 w-12 text-white" />
            </div>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mb-3 text-4xl font-bold text-gray-900 md:text-5xl"
          >
            Փաթեթներ և Դահլիճի Վարձակալություն
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mx-auto max-w-2xl text-base text-gray-600 md:text-lg"
          >
            GoCinema-ն ոչ միայն ֆիլմեր է ցուցադրում։ Ծննդյան ակցիա ընթացիկ
            սեանսում, փակ կինոդիտում, կորպորատիվ հանդիպում կամ ռոմանտիկ
            անակնկալ՝ դահլիճը ձեր միջոցառման վայրն է։
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.28 }}
            className="mt-6 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={() => openCallback('other')}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-slate-800"
            >
              <PhoneCall className="h-4 w-4" />
              Պատվիրել զանգ
            </button>
            <Link
              href={SITE_URL.PACKAGES_SLIDE}
              className="inline-flex items-center rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              21:9 սլայդ նկարելու համար
            </Link>
          </motion.div>
        </div>

        <div className="mx-auto max-w-6xl space-y-12">
          <HallGallery />

          {/* Packages */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            {packages.map((pkg, index) => {
              const Icon = pkg.icon;
              return (
                <motion.div
                  key={pkg.id}
                  id={pkg.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.15 + index * 0.1 }}
                  className="flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-lg transition-shadow hover:shadow-xl"
                >
                  <div
                    className={`bg-linear-to-br ${pkg.gradient} p-6 text-white`}
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
                        <Icon className="h-7 w-7" />
                      </div>
                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
                        {pkg.badge}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold leading-tight">
                      {pkg.title}
                    </h2>
                    <p className="mt-1 text-sm text-white/80">{pkg.subtitle}</p>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <p className="mb-5 text-sm leading-relaxed text-gray-600">
                      {pkg.description}
                    </p>
                    <ul className="mb-6 space-y-2.5">
                      {pkg.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2 text-sm text-gray-700"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openCallback(pkg.id as PackageLeadPackageId)
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                      >
                        <PhoneCall className="h-4 w-4" />
                        Պատվիրել զանգ
                      </button>
                      <Link
                        href={`${SITE_URL.CONTACTS}?subject=${encodeURIComponent(
                          `Հետաքրքրված եմ «${pkg.title}» փաթեթով`
                        )}`}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                      >
                        Գրել հաղորդագրություն
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Amenities */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="rounded-2xl border border-gray-100 bg-white p-8 shadow-lg"
          >
            <div className="mb-6">
              <h2 className="mb-1 text-2xl font-bold text-gray-900">
                Ինչ է ներառում մեր տարածքը
              </h2>
              <p className="text-sm text-gray-600">
                Յուրաքանչյուր փաթեթ օգտվում է մեր ժամանակակից տեխնիկայից և
                հարմարություններից։
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {amenities.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-gray-100 bg-linear-to-b from-slate-50 to-white p-6"
                  >
                    <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-3 text-slate-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mb-1 text-base font-semibold text-gray-900">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-gray-600">
                      {item.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* How it works */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="rounded-2xl border border-gray-100 bg-white p-8 shadow-lg"
          >
            <div className="mb-6">
              <h2 className="mb-1 text-2xl font-bold text-gray-900">
                Ինչպես է աշխատում
              </h2>
              <p className="text-sm text-gray-600">
                Ընդամենը երեք քայլ՝ ձեր միջոցառումը կազմակերպելու համար։
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="relative">
                    <div className="mb-3 flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                        {index + 1}
                      </div>
                      <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                    <h3 className="mb-1 text-lg font-semibold text-gray-900">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-gray-600">
                      {step.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="rounded-2xl bg-linear-to-br from-slate-900 via-slate-800 to-slate-950 p-8 text-white shadow-xl md:p-10"
          >
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="max-w-xl">
                <h2 className="mb-3 flex items-center gap-3 text-2xl font-bold md:text-3xl">
                  <Film className="h-7 w-7 text-red-300" />
                  Պատրա՞ստ եք ամրագրել ձեր օրը
                </h2>
                <p className="text-sm leading-relaxed text-white/85 md:text-base">
                  Թողեք համարը՝ մենք կզանգենք և կհամաձայնեցնենք փաթեթը,
                  ամսաթիվը ու մանրամասները։ Կամ զանգահարեք հիմա։
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-white/80">
                  <span className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Ամեն օր՝ 13:00 – 24:00
                  </span>
                  <span className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Մինչև 42 հյուր
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-3">
                <button
                  type="button"
                  onClick={() => openCallback('other')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-center text-sm font-semibold text-slate-900 shadow-md transition-colors hover:bg-gray-100"
                >
                  <PhoneCall className="h-4 w-4 text-red-600" />
                  Պատվիրել զանգ
                </button>
                <a
                  href="tel:+37477769668"
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <Phone className="h-4 w-4" />
                  +374 77 769 668
                </a>
                <Link
                  href={SITE_URL.CONTACTS}
                  className="text-center text-xs font-medium text-white/60 underline-offset-2 hover:text-white hover:underline"
                >
                  Կամ գրել կոնտակտների էջից
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <PackageCallbackForm
        open={callbackOpen}
        onClose={() => setCallbackOpen(false)}
        initialPackageId={selectedPackage}
      />
    </div>
  );
}
