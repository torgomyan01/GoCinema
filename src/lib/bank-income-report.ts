import { formatDateKey, formatMonthYearHy } from '@/lib/format';

export type BankIncomeDayRow = {
  dateKey: string;
  tickets: number;
  products: number;
  packages: number;
  cash: number;
  card: number;
  total: number;
  salesCount: number;
  returnsCount: number;
};

export type BankIncomeMonthRow = {
  monthKey: string;
  label: string;
  tickets: number;
  products: number;
  packages: number;
  cash: number;
  card: number;
  total: number;
  salesCount: number;
  returnsCount: number;
  daysWithIncome: number;
};

export type BankIncomeReport = {
  from: string;
  to: string;
  generatedAt: string;
  totals: {
    tickets: number;
    products: number;
    packages: number;
    cash: number;
    card: number;
    total: number;
    salesCount: number;
    returnsCount: number;
  };
  months: BankIncomeMonthRow[];
  days: BankIncomeDayRow[];
};

function round2(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

function emptyDay(dateKey: string): BankIncomeDayRow {
  return {
    dateKey,
    tickets: 0,
    products: 0,
    packages: 0,
    cash: 0,
    card: 0,
    total: 0,
    salesCount: 0,
    returnsCount: 0,
  };
}

function monthKeyFromDateKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function buildBankIncomeReport(input: {
  fromKey: string;
  toKey: string;
  fiscal: Array<{
    printedAt: Date;
    operation: string;
    paymentMethod: string;
    tickets: number;
    products: number;
  }>;
  packages: Array<{
    at: Date;
    amount: number;
  }>;
}): BankIncomeReport {
  const dayMap = new Map<string, BankIncomeDayRow>();

  const ensure = (key: string) => {
    let row = dayMap.get(key);
    if (!row) {
      row = emptyDay(key);
      dayMap.set(key, row);
    }
    return row;
  };

  for (const receipt of input.fiscal) {
    const key = formatDateKey(receipt.printedAt);
    if (!key || key < input.fromKey || key > input.toKey) continue;
    const row = ensure(key);
    const isSale = receipt.operation !== 'return';
    const sign = isSale ? 1 : -1;
    const tickets = round2(receipt.tickets) * sign;
    const products = round2(receipt.products) * sign;
    const lineTotal = round2(tickets + products);
    row.tickets = round2(row.tickets + tickets);
    row.products = round2(row.products + products);
    row.total = round2(row.total + lineTotal);

    const method = String(receipt.paymentMethod || 'cash').toLowerCase();
    if (method === 'card') {
      row.card = round2(row.card + lineTotal);
    } else {
      row.cash = round2(row.cash + lineTotal);
    }

    if (isSale) row.salesCount += 1;
    else row.returnsCount += 1;
  }

  for (const pkg of input.packages) {
    const key = formatDateKey(pkg.at);
    if (!key || key < input.fromKey || key > input.toKey) continue;
    const amount = round2(pkg.amount);
    if (amount <= 0) continue;
    const row = ensure(key);
    row.packages = round2(row.packages + amount);
    row.total = round2(row.total + amount);
    // Փաթեթները չեն անցնում ՀԴՄ-ով՝ դրանք առանձին սյունակում են,
    // վճարման եղանակը անհայտ է, ուստի կանխիկ/քարտ չենք բաժանում։
    row.salesCount += 1;
  }

  const days = Array.from(dayMap.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  const monthMap = new Map<string, BankIncomeMonthRow>();
  for (const day of days) {
    const mk = monthKeyFromDateKey(day.dateKey);
    let month = monthMap.get(mk);
    if (!month) {
      month = {
        monthKey: mk,
        label: formatMonthYearHy(`${mk}-01T12:00:00+04:00`),
        tickets: 0,
        products: 0,
        packages: 0,
        cash: 0,
        card: 0,
        total: 0,
        salesCount: 0,
        returnsCount: 0,
        daysWithIncome: 0,
      };
      monthMap.set(mk, month);
    }
    month.tickets = round2(month.tickets + day.tickets);
    month.products = round2(month.products + day.products);
    month.packages = round2(month.packages + day.packages);
    month.cash = round2(month.cash + day.cash);
    month.card = round2(month.card + day.card);
    month.total = round2(month.total + day.total);
    month.salesCount += day.salesCount;
    month.returnsCount += day.returnsCount;
    if (day.total !== 0) month.daysWithIncome += 1;
  }

  const months = Array.from(monthMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  const totals = days.reduce(
    (acc, day) => ({
      tickets: round2(acc.tickets + day.tickets),
      products: round2(acc.products + day.products),
      packages: round2(acc.packages + day.packages),
      cash: round2(acc.cash + day.cash),
      card: round2(acc.card + day.card),
      total: round2(acc.total + day.total),
      salesCount: acc.salesCount + day.salesCount,
      returnsCount: acc.returnsCount + day.returnsCount,
    }),
    {
      tickets: 0,
      products: 0,
      packages: 0,
      cash: 0,
      card: 0,
      total: 0,
      salesCount: 0,
      returnsCount: 0,
    }
  );

  return {
    from: input.fromKey,
    to: input.toKey,
    generatedAt: new Date().toISOString(),
    totals,
    months,
    days,
  };
}

function amd(value: number): string {
  return Math.round(value).toLocaleString('hy-AM');
}

/** Տպելու համար HTML (բրաուզերում Save as PDF) */
export function bankIncomePrintHtml(report: BankIncomeReport): string {
  const monthRows = report.months
    .map(
      (m) => `<tr>
      <td>${escapeHtml(m.label)}</td>
      <td class="num">${amd(m.tickets)}</td>
      <td class="num">${amd(m.products)}</td>
      <td class="num">${amd(m.packages)}</td>
      <td class="num">${amd(m.cash)}</td>
      <td class="num">${amd(m.card)}</td>
      <td class="num total">${amd(m.total)}</td>
    </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="hy">
<head>
  <meta charset="utf-8" />
  <title>GoCinema — Եկամուտների հաշվետվություն</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #111; margin: 24px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { color: #555; font-size: 13px; margin-bottom: 16px; }
    .summary { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 18px; }
    .card { border: 1px solid #ddd; border-radius: 8px; padding: 10px 14px; min-width: 140px; }
    .card .label { font-size: 11px; color: #666; }
    .card .value { font-size: 18px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
    th { background: #f3f4f6; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.total { font-weight: 700; }
    tfoot td { background: #f9fafb; font-weight: 700; }
    .note { margin-top: 14px; font-size: 11px; color: #666; line-height: 1.4; }
    @media print {
      body { margin: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()" style="margin-bottom:12px;padding:8px 14px;cursor:pointer;">Տպել / Պահել որպես PDF</button>
  <h1>GoCinema — Եկամուտների հաշվետվություն</h1>
  <div class="sub">Ժամանակահատված՝ ${escapeHtml(report.from)} — ${escapeHtml(report.to)} · Ստեղծված՝ ${escapeHtml(new Date(report.generatedAt).toLocaleString('hy-AM'))}</div>
  <div class="summary">
    <div class="card"><div class="label">Ընդհանուր եկամուտ</div><div class="value">${amd(report.totals.total)} ֏</div></div>
    <div class="card"><div class="label">Տոմսեր</div><div class="value">${amd(report.totals.tickets)} ֏</div></div>
    <div class="card"><div class="label">Ապրանքներ</div><div class="value">${amd(report.totals.products)} ֏</div></div>
    <div class="card"><div class="label">Փաթեթներ</div><div class="value">${amd(report.totals.packages)} ֏</div></div>
    <div class="card"><div class="label">Կանխիկ / Անկանխիկ</div><div class="value">${amd(report.totals.cash)} / ${amd(report.totals.card)}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Ամիս</th>
        <th class="num">Տոմսեր</th>
        <th class="num">Ապրանքներ</th>
        <th class="num">Փաթեթներ</th>
        <th class="num">Կանխիկ</th>
        <th class="num">Անկանխիկ</th>
        <th class="num">Ընդամենը</th>
      </tr>
    </thead>
    <tbody>${monthRows}</tbody>
    <tfoot>
      <tr>
        <td>Ընդամենը</td>
        <td class="num">${amd(report.totals.tickets)}</td>
        <td class="num">${amd(report.totals.products)}</td>
        <td class="num">${amd(report.totals.packages)}</td>
        <td class="num">${amd(report.totals.cash)}</td>
        <td class="num">${amd(report.totals.card)}</td>
        <td class="num">${amd(report.totals.total)}</td>
      </tr>
    </tfoot>
  </table>
  <p class="note">
    Հաշվետվությունը ներառում է միայն եկամուտը՝ տպված ՀԴՄ վաճառքներ (տոմս + ապրանք)՝ հանած վերադարձները, ինչպես նաև հաստատված/սպասվող փաթեթների պատվերների գումարը։
    Ծախսերը, հարկերը և վճարումները այս հաշվետվությունում չեն ներառված։
  </p>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
