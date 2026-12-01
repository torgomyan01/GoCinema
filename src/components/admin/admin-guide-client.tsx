'use client';

import { useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import AdminGuideKeys from '@/components/admin/admin-guide-keys';

type GuideBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'note'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'code'; label: string; code: string };

type GuideSection = {
  id: string;
  title: string;
  lead: string;
  blocks: GuideBlock[];
};

function withOrigin(value: string, origin: string): string {
  return value.replaceAll('__ORIGIN__', origin);
}

const SECTIONS: GuideSection[] = [
  {
    id: 'roles',
    title: 'Մուտք և դերեր',
    lead: 'Ադմինի ամբողջ մենյուն բաց է միայն ադմինիստրատորի դերի համար։',
    blocks: [
      {
        type: 'ul',
        items: [
          'Մուտքը՝ կայքի հաշվի էջից։ Դրանից հետո բացիր Ադմինը։',
          'Ադմինիստրատորը տեսնում է ամբողջ մենյուն, ներառյալ ֆիլմերը, հաշվետվությունները և այս հրահանգները։',
          'Աշխատակիցը և մոդերատորը տեսնում են միայն Դրամարկղը, ՀԴՄ-ն, Ֆիսկալ կտրոնները և Աջակցությունը։',
          'Ֆիլմարտադրողը ադմին չի մտնում։ Նա իրեն կցված ֆիլմերի էջն է տեսնում՝ /producer։',
        ],
      },
    ],
  },
  {
    id: 'movie-order',
    title: 'Ֆիլմ և ցուցադրություն',
    lead: 'Սկզբում ֆիլմը, հետո ցուցադրությունները։ Առանց ցուցադրության ֆիլմը ժամանակացույցում չի երևա։',
    blocks: [
      {
        type: 'ol',
        items: [
          'Ֆիլմեր → Ավելացնել ֆիլմ։ Պարտադիր են անվանումը, տևողությունը (րոպե), ժանրը և թողարկման օրը։',
          'Slug-ը ֆիլմի լատինատառ հասցեն է, օրինակ orinak-film։ Հայերեն անվան դեպքում գրիր այն ինքդ. դատարկ slug-ը անվանումից չի ստացվի։',
          'Լրացրու տարիքային սահմանը, թրեյլերի հղումը, նկարագրությունը (մոտ 300–350 նիշ) և պոստերը։',
          'Ձևի վերևում կա «Լրացնել JSON-ով»։ Օրինակ JSON-ը լրացնում է տեքստային դաշտերը։ Նկարը, ընկերությունը, ֆիլմարտադրողը և պայմանագիրը JSON-ով չեն գալիս. դրանք դիր ձևում։',
          'Հաշվետվության հաճախությունը՝ ամեն օր, ամեն 3 օրը, ամեն շաբաթ կամ ամեն ամիս։ Ադմինը կայք մտնելիս օրը մեկ անգամ ստուգվում է, և եկած հաշվետվությունը գնում է կցված ընկերության email-ին։',
          'Կցիր ֆիլմարտադրող օգտատերերին, որ նրանք տեսնեն ֆիլմը իրենց էջում, և ընկերությանը՝ email հաշվետվության համար։',
          'Պայմանագիրը կցիր ֆիլմի ձևում կամ Պայմանագրեր բաժնում։ Սա ագենտի API-ով չի արվում։',
          'Ցուցադրություններ բաժնում ընտրիր օրը, սկզբի ժամը և գինը։ Ավարտի ժամը հաշվվում է ֆիլմի տևողությամբ։ Դահլիճը մեկն է։',
          'Նույն ժամին արդեն սեանս կամ փաթեթի պատվեր լինելու դեպքում (փաթեթի շուրջ 30 րոպե նախապատրաստում) ցուցադրությունը չի պահվի։',
          'Արխիվացնելը ֆիլմը հանում է կայքից։ Տոմսերի և վճարումների պատմությունը մնում է։ Արխիվից կարելի է վերականգնել։',
        ],
      },
      {
        type: 'note',
        text: 'Ամսական հոնորարի փոխանցումները հաշվետվության նամակից առանձին են։ Ֆիլմեր → Փոխանցումներ. գումարը ամսվա վաճառված տոմսերից է, ըստ ֆիլմի տոկոսի։',
      },
    ],
  },
  {
    id: 'day',
    title: 'Օրվա աշխատանք',
    lead: 'Դրամարկղն ու հաճախորդի մուտքը առանձին են ֆիլմ ավելացնելուց։',
    blocks: [
      {
        type: 'ul',
        items: [
          'Գլխավոր էջում երևում են օրվա թվերը, առաջիկա ծննդյան օրերը և ապրանքի պահանջարկը։',
          'Հաճախորդի մուտք՝ տոմսի QR-ը սկանավորելու համար, երբ հանդիսատեսը գալիս է։',
          'Դրամարկղ՝ տեղում տոմս վաճառելու և ամրագրելու համար։',
          'ՀԴՄ Agent-ը աշխատում է դրամարկղի համակարգչում, ոչ թե կայքի սերվերում։ Կայքի ՀԴՄ էջը այդ ծրագրին է դիմում։',
          'Ֆիսկալ կտրոններ բաժնում երևում են թողարկված կտրոնները։',
          'Ծախսեր և Հաշվապահություն՝ օրվա ծախսերն ու հաշվառումը։',
        ],
      },
    ],
  },
  {
    id: 'menu',
    title: 'Մենյուի բաժինները',
    lead: 'Կարճ, թե որ բաժինը ինչի համար է։',
    blocks: [
      {
        type: 'table',
        headers: ['Բաժին', 'Ինչի համար է'],
        rows: [
          ['Ֆիլմեր', 'Ֆիլմ ավելացնել, խմբագրել, արխիվացնել, արտադրող, ընկերություն, հաշվետվություն, փոխանցում'],
          ['Ցուցադրություններ', 'Սեանսի օր, ժամ և գին։ Մեկ դահլիճ'],
          ['Փաթեթների պատվերներ', 'Փակ դիտում, կորպորատիվ, ժամադրություն։ Այդ ժամին սեանս դնել չի լինի'],
          ['Պրեմիերաներ', 'Պրեմիերայի քարտը կայքում'],
          ['Նստատեղեր', 'Դահլիճի նստատեղերի ցանցը'],
          ['Ապրանքներ / Միավորներ', 'Բարի ապրանքները և պահեստի միավորները'],
          ['Տոմսեր / Վճարումներ', 'Վաճառված տոմսերը և վճարումների կարգավիճակը'],
          ['Ծանուցումներ', 'Կայքի ծանուցումները'],
          ['Օգտատերեր', 'Հաշիվներ և դերեր՝ ադմին, աշխատակից, ֆիլմարտադրող'],
          ['Բոնուսային համակարգ', 'Բոնուսի կանոնները'],
          ['Հաճախակի հարցեր', 'Կայքի FAQ-ի տեքստերը'],
          ['Կոնտակտներ / Աջակցություն', 'Կայքից եկած նամակները և աջակցության դիմումները'],
          ['Ընկերություններ', 'Գործընկեր ընկերություն, ՀՎՀՀ, email՝ հաշվետվության համար'],
          ['Պայմանագրեր', 'Լիցենզիայի պայմանագիր և արտադրողի հաշվետվության ուղարկում'],
          ['SMM', 'Stories և պոստերի նկարներ, պրեմիերայի և թրեյլերի վիդեո, caption'],
        ],
      },
    ],
  },
  {
    id: 'keys',
    title: 'API բանալիներ',
    lead: 'Ամեն ագենտի կամ տեղի համար առանձին բանալի սարքի։ Նույն բանալին կարող ես տալ մի քանի տեղ, եթե ուզում ես։',
    blocks: [
      {
        type: 'ul',
        items: [
          'Գրիր անուն (օրինակ «Instagram ագենտ») և սեղմիր Ստեղծել։ Կարող ես ունենալ մինչև 10 ակտիվ բանալի։',
          'Ամբողջ բանալին երևում է միայն ստեղծելու պահին։ Պատճենիր և պահիր այդ տեղում։',
          'Կանչի վերնագիրը՝ Authorization: Bearer և այդ բանալին։',
          'Այլևս չօգտագործվող բանալին անջատիր։ Անջատած բանալին նորից չի աշխատի։',
        ],
      },
    ],
  },
  {
    id: 'api',
    title: 'Ագենտի API-ներ',
    lead: 'Սկզբում ֆիլմը, պատասխանից վերցրու id-ն, հետո դրանով ցուցադրությունները։',
    blocks: [
      {
        type: 'p',
        text: 'Ցանկը GET է, ֆիլմ և ցուցադրություն ավելացնելը՝ POST։ Authorization վերնագրում դիր այս էջից ստեղծած բանալին։',
      },
      {
        type: 'note',
        text: 'Բանալին տուր միայն այն ագենտին, որին վստահում ես ֆիլմ և ցուցադրություն ավելացնել։ Այն ադմինի գաղտնաբառը չէ, բայց այս երկու գործողությունը բացում է։',
      },
      {
        type: 'table',
        headers: ['Կոդ', 'Ինչ է նշանակում'],
        rows: [
          ['201', 'Ստեղծվեց'],
          ['400', 'Դաշտը սխալ է կամ պակասում է'],
          ['401', 'Բանալին սխալ է'],
          ['404', 'Այդ movieId-ով ֆիլմ չկա'],
          ['409', 'Slug-ը զբաղված է, կամ դահլիճն այդ ժամին զբաղված է'],
          ['429', 'Շատ կանչ մեկ րոպեում (սահմանը 60)'],
          ['503', 'Դեռ ոչ մի աշխատող բանալի չկա'],
        ],
      },
    ],
  },
  {
    id: 'api-movie',
    title: 'Ֆիլմ ավելացնել',
    lead: 'POST __ORIGIN__/api/agent/movies',
    blocks: [
      {
        type: 'p',
        text: 'Մարմինը JSON է, նույն դաշտերով, ինչ ադմինի «Օրինակ JSON»-ը, գումարած նկարը։ Պայմանագիր, ֆիլմարտադրող և ընկերություն այս API-ով չեն կցվում. դրանք հետո ադմինից։',
      },
      {
        type: 'table',
        headers: ['Դաշտ', 'Պարտադիր', 'Ինչ գրել'],
        rows: [
          ['title', 'այո', 'Ֆիլմի անվանումը'],
          ['slug', 'այո, եթե անունը հայերեն է', 'Լատինատառ, օրինակ orinak-film։ Կրկնվել չի կարող'],
          ['duration', 'այո', 'Տևողությունը րոպեով, օրինակ 120'],
          ['genre', 'այո', 'Ժանրը, օրինակ Դրամա'],
          ['releaseDate', 'այո', 'YYYY-MM-DD, օրինակ 2026-11-15'],
          ['ageRating', 'ոչ', '0+, 6+, 12+, 14+, 15+, 16+, 18+, 21+'],
          ['trailerUrl', 'ոչ', 'Թրեյլերի https հղում'],
          ['description', 'ոչ', 'Կարճ նկարագրություն, մոտ 300–350 նիշ'],
          ['reportFrequency', 'ոչ', 'daily, every_3_days, weekly, monthly։ Դատարկը weekly է'],
          ['image', 'ոչ', 'data:image/...;base64,... կամ հանրային https հասցե։ Ֆայլը պահվում է սերվերում'],
        ],
      },
      {
        type: 'code',
        label: 'JSON',
        code: `{
  "title": "Օրինակ ֆիլմ",
  "slug": "orinak-film",
  "duration": 120,
  "ageRating": "12+",
  "genre": "Դրամա",
  "releaseDate": "2026-11-15",
  "trailerUrl": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "description": "Ֆիլմի կարճ նկարագրություն՝ մոտ 300–350 նիշ։",
  "reportFrequency": "weekly",
  "image": "https://example.com/poster.jpg"
}`,
      },
      {
        type: 'p',
        text: 'Նկարը կարելի է նաև ֆայլով ուղարկել՝ multipart/form-data, դաշտի անունը image։ Թույլատրվում են JPEG, PNG, WebP, GIF, մինչև 5MB։ Մնացած դաշտերը նույն ձևի տեքստային դաշտերն են։',
      },
      {
        type: 'code',
        label: 'Կանչ',
        code: `curl -X POST __ORIGIN__/api/agent/movies \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Օրինակ ֆիլմ","slug":"orinak-film","duration":120,"genre":"Դրամա","releaseDate":"2026-11-15"}'`,
      },
      {
        type: 'p',
        text: 'YOUR_KEY-ի տեղը դիր «API բանալիներ» բաժնից ստեղծած բանալին։ Հաջող պատասխանում կա movie.id։ Եթե ֆիլմն արդեն կա, մի ստեղծիր նորից. վերցրու id-ն ցանկից։ Եթե slug-ն արդեն կա, պատասխանը 409 է և գալիս է existingMovie.id։',
      },
    ],
  },
  {
    id: 'api-list',
    title: 'Ֆիլմերի ցանկ',
    lead: 'GET __ORIGIN__/api/agent/movies',
    blocks: [
      {
        type: 'p',
        text: 'Սա ագենտին տալիս է բոլոր ֆիլմերը JSON-ով՝ id, անուն, slug, տևողություն և արդեն դրված առաջիկա ցուցադրությունները։ Ցուցադրություն սարքելուց առաջ գտիր ֆիլմն այստեղ և վերցրու id-ն։ Փնտրելիս ավելացրու ?q=՝ անունի կամ slug-ի մի կտոր։',
      },
      {
        type: 'code',
        label: 'Կանչ',
        code: `curl __ORIGIN__/api/agent/movies?q=որինակ \\
  -H "Authorization: Bearer YOUR_KEY"`,
      },
      {
        type: 'code',
        label: 'Պատասխան',
        code: `{
  "success": true,
  "movies": [
    {
      "id": 12,
      "title": "Օրինակ ֆիլմ",
      "slug": "orinak-film",
      "duration": 120,
      "genre": "Դրամա",
      "ageRating": "12+",
      "releaseDate": "2026-11-15",
      "isActive": true,
      "screenings": [
        {
          "id": 40,
          "startTime": "2026-12-10T15:00:00.000Z",
          "endTime": "2026-12-10T17:00:00.000Z",
          "basePrice": 2000
        }
      ]
    }
  ]
}`,
      },
      {
        type: 'ul',
        items: [
          'movie.id-ն դիր ցուցադրություն ստեղծելու movieId-ում։',
          'duration-ով կարող ես չուղարկել endTime. ավարտը կհաշվվի ինքն իրեն։',
          'screenings-ը արդեն զբաղված ժամերն են։ Նույն ժամին նոր ցուցադրություն մի դիր։',
          'isActive: false նշանակում է ֆիլմն արխիվում է։',
        ],
      },
    ],
  },
  {
    id: 'api-screening',
    title: 'Ցուցադրություն ավելացնել',
    lead: 'POST __ORIGIN__/api/agent/screenings',
    blocks: [
      {
        type: 'p',
        text: 'movieId-ն ցանկի կամ ֆիլմ ստեղծելու պատասխանի id-ն է։ Ժամը Երևանի ժամն է (UTC+4), եթե ժամային գոտի չես գրել։ endTime չուղարկելու դեպքում ավարտը հաշվվում է ֆիլմի տևողությամբ։ basePrice չուղարկելու դեպքում գինը 2000 դրամ է։ Դահլիճը ընտրվում է ինքն իրեն։',
      },
      {
        type: 'code',
        label: 'Մեկ ցուցադրություն',
        code: `{
  "movieId": 12,
  "date": "2026-12-10",
  "startTime": "19:00",
  "basePrice": 2000
}`,
      },
      {
        type: 'code',
        label: 'Մի քանի ցուցադրություն մեկ կանչով',
        code: `{
  "movieId": 12,
  "basePrice": 2000,
  "screenings": [
    { "date": "2026-12-10", "startTime": "16:00" },
    { "date": "2026-12-10", "startTime": "19:00", "endTime": "21:10" },
    { "date": "2026-12-11", "startTime": "19:00" }
  ]
}`,
      },
      {
        type: 'ul',
        items: [
          'date-ը YYYY-MM-DD է, startTime-ը և endTime-ը՝ HH:mm։',
          'Կարելի է նաև մեկ դաշտով՝ startTime: "2026-12-10T19:00"։ Առանց գոտու սա էլ Երևանի ժամ է։',
          'Եթե ավարտի ժամը նույն օրվա սկզբից շուտ է (օրինակ 23:30–01:15), ավարտը համարվում է հաջորդ օրը։',
          'Զբաղված ժամի դեպքում այդ ցուցադրությունը չի գրվում։ Մի քանիսը միասին ուղարկելիս արդեն պահվածները մնում են screenings ցուցակում, իսկ failedIndex-ը ցույց է տալիս, թե որը չանցավ։ Չանցածը ուղղիր և ուղարկիր միայն մնացածները, արդեն ստեղծվածները նորից մի ուղարկիր։',
        ],
      },
      {
        type: 'code',
        label: 'Կանչ',
        code: `curl -X POST __ORIGIN__/api/agent/screenings \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"movieId":12,"date":"2026-12-10","startTime":"19:00","basePrice":2000}'`,
      },
    ],
  },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        });
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/10 px-2.5 text-xs font-medium text-slate-100 hover:bg-white/15"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Պատճենվեց' : 'Պատճենել'}
    </button>
  );
}

function BlockView({ block, origin }: { block: GuideBlock; origin: string }) {
  if (block.type === 'p') {
    return (
      <p className="text-sm leading-6 text-gray-700">{withOrigin(block.text, origin)}</p>
    );
  }

  if (block.type === 'note') {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        {withOrigin(block.text, origin)}
      </p>
    );
  }

  if (block.type === 'ul' || block.type === 'ol') {
    const List = block.type === 'ol' ? 'ol' : 'ul';
    return (
      <List
        className={`space-y-2 text-sm leading-6 text-gray-700 ${
          block.type === 'ol' ? 'list-decimal pl-5' : 'list-disc pl-5'
        }`}
      >
        {block.items.map((item) => (
          <li key={item}>{withOrigin(item, origin)}</li>
        ))}
      </List>
    );
  }

  if (block.type === 'table') {
    return (
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              {block.headers.map((header) => (
                <th key={header} className="px-3 py-2 font-semibold">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.join('|')} className="border-t border-gray-100">
                {row.map((cell, cellIndex) => (
                  <td
                    key={`${row[0]}-${cellIndex}`}
                    className="px-3 py-2 align-top text-gray-800"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const code = withOrigin(block.code, origin);
  return (
    <div className="overflow-hidden rounded-xl bg-slate-900">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2">
        <p className="text-xs font-medium text-slate-300">{block.label}</p>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto px-3 py-3 text-xs leading-5 text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function AdminGuideClient({ origin }: { origin: string }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <div className="rounded-xl bg-white px-4 py-4 shadow-lg sm:px-5">
        <h1 className="text-xl font-bold text-gray-900">Հրահանգներ</h1>
        <p className="mt-1 text-sm leading-6 text-gray-600">
          Բացիր միայն այն բաժինը, որ պետք է։ Ֆիլմը սկզբում, ցուցադրությունները՝ ֆիլմի id-ով։
        </p>
      </div>

      <div className="overflow-hidden rounded-xl bg-white shadow-lg">
        {SECTIONS.map((section) => {
          const open = openId === section.id;
          return (
            <section key={section.id} id={section.id} className="border-b border-gray-100 last:border-b-0">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : section.id)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-gray-50 sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-900">
                    {section.title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-gray-500">
                    {withOrigin(section.lead, origin)}
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {open && (
                <div className="space-y-4 px-4 pb-4 sm:px-5">
                  {section.id === 'keys' && <AdminGuideKeys />}
                  {section.blocks.map((block, index) => (
                    <BlockView
                      key={`${section.id}-${index}`}
                      block={block}
                      origin={origin}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
