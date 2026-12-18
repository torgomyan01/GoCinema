import {
  Briefcase,
  Cake,
  Gift,
  Heart,
  PartyPopper,
  type LucideIcon,
} from 'lucide-react';

export interface PackageItem {
  id: string;
  icon: LucideIcon;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  features: string[];
  gradient: string;
  iconBg: string;
  accent: string;
  slideImage: string;
}

export const packages: PackageItem[] = [
  {
    id: 'birthday',
    icon: Cake,
    badge: 'Ծննդյան ակցիա',
    title: 'Ծննդյան Փաթեթ',
    subtitle: 'Birthday at the Cinema',
    description:
      'Նշեք ծնունդը GoCinema-ում՝ ընկերների հետ միասին դիտեք ընթացիկ սեանսի ֆիլմը և օգտվեք ծննդյան առթիվ հատուկ առաջարկից։ Իդեալական է մանկական և մեծահասակների ծնունդների համար՝ առանց ամբողջ դահլիճը վարձակալելու։',
    features: [
      'Ծննդյան խմբով ֆիլմի դիտում ընթացիկ սեանսում',
      'Ծննդյան ակցիա՝ հյուրասիրություն կինոբարից',
      'Հարմար սեանսի և ֆիլմի ընտրություն',
      'Լուսանկարվելու անկյուն և փոքր անակնկալ ծնունդի համար',
    ],
    gradient: 'from-amber-500 via-orange-500 to-rose-500',
    iconBg: 'bg-amber-500/20 text-amber-300',
    accent: 'text-amber-300',
    slideImage: '/images/packages/pkg-birthday.png',
  },
  {
    id: 'private-party',
    icon: PartyPopper,
    badge: 'Ամենապահանջվածը',
    title: 'Փակ Կինոդիտում',
    subtitle: 'Private Party',
    description:
      'Ամբողջ դահլիճի վարձակալություն երեկույթների, ընկերական հավաքույթների կամ մեծ խմբերի համար։ Դուք ընտրում եք ֆիլմը կամ սեփական տեսանյութը՝ 2–3 ժամ միայն ձեր հյուրերի համար։',
    features: [
      'Ամբողջ դահլիճը՝ միայն ձեր հյուրերի համար',
      'Ֆիլմի կամ սեփական տեսանյութի ընտրություն',
      '2–3 ժամ վարձակալություն',
      'Կինոբարի սպասարկում՝ պոպկորն և ըմպելիքներ',
    ],
    gradient: 'from-purple-600 via-fuchsia-600 to-pink-600',
    iconBg: 'bg-purple-500/20 text-purple-300',
    accent: 'text-purple-300',
    slideImage: '/images/packages/pkg-private-party.png',
  },
  {
    id: 'corporate',
    icon: Briefcase,
    badge: 'Բիզնեսի համար',
    title: 'Կորպորատիվ և Պրեզենտացիոն Փաթեթ',
    subtitle: 'Business & Presentation',
    description:
      'Տեղական բիզնեսները կարող են օգտագործել տարածքը իրենց աշխատակիցների համար սեմինարներ, թիմ-բիլդինգներ կամ պրեզենտացիաներ անելու նպատակով։',
    features: [
      '8K պրոյեկտոր և մեծ պրոյեկցիոն էկրան',
      'Իդեալական սլայդների ու գրաֆիկների համար',
      'Սեմինար, թիմ-բիլդինգ կամ պրեզենտացիա',
      'Պրոֆեսիոնալ ձայնային համակարգ',
    ],
    gradient: 'from-blue-600 via-indigo-600 to-violet-600',
    iconBg: 'bg-blue-500/20 text-blue-300',
    accent: 'text-blue-300',
    slideImage: '/images/packages/pkg-corporate.png',
  },
  {
    id: 'vip-date',
    icon: Heart,
    badge: 'Հատուկ առիթներ',
    title: 'Ռոմանտիկ Ժամադրություն',
    subtitle: 'VIP Date',
    description:
      'Դահլիճի վարձակալություն միայն երկու հոգու համար՝ ամուսնության առաջարկությունների կամ հատուկ անակնկալների նպատակով։',
    features: [
      'Ամբողջ դահլիճը՝ միայն երկուսի համար',
      'Իդեալական ամուսնության առաջարկության համար',
      'Անհատական անակնկալների կազմակերպում',
    ],
    gradient: 'from-rose-600 via-red-600 to-orange-600',
    iconBg: 'bg-rose-500/20 text-rose-300',
    accent: 'text-rose-300',
    slideImage: '/images/packages/pkg-vip-date.png',
  },
  {
    id: 'secret-santa',
    icon: Gift,
    badge: 'Ձմեռային խաղ',
    title: 'Secret Santa',
    subtitle: 'Movie + Gift Exchange',
    description:
      'Դիտեք ֆիլմը ընկերների հետ, հետո խաղացեք Secret Santa՝ պրոյեկտորի վրա անունները հերթով կանչվում են, և ամեն մեկը նվեր է տալիս իր զույգին։',
    features: [
      'Ֆիլմի դիտում խմբով',
      'Secret Santa զույգերի ցանկ և սլայդեր',
      'Պրոյեկտորի 21:9 ցուցադրում',
      'Հղում՝ ցանկը լրացնելու համար',
    ],
    gradient: 'from-emerald-700 via-teal-700 to-cyan-800',
    iconBg: 'bg-emerald-500/20 text-emerald-300',
    accent: 'text-emerald-300',
    slideImage: '/images/packages/pkg-private-party.png',
  },
];
