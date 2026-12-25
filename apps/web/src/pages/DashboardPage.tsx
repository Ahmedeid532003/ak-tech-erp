import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageMinus, Truck, Users, Wallet } from 'lucide-react';
import { api, formatDate, formatMoney, formatPercent, formatRelative, formatQty } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { dueTone } from '../lib/due';
import { NAV_ITEMS, QUICK_ACTIONS, canAccess } from '../lib/nav';
import { AmountTd, AmountTh, DateRangeFilter, Empty, Figure, PageSkeleton, StatusBadge, Table, Td, Th, todayIso } from '../components/ui';
import { AreaChart, BarList, TrendLines } from '../components/charts';

type Dash = {
  salesToday: { total: number; count: number };
  purchasesToday: { total: number; count: number };
  cashBalance: number;
  cashAccounts?: { id: string; code: string; name: string; balance: number; accountType?: string }[];
  lowStock: { name: string; quantity: number; minStock: number; warehouseName: string }[];
  recentSales: { id: string; number: string; total: number; status: string; invoiceDate: string; customer: { name: string }; createdBy?: { fullName: string } | null }[];
  recentPurchases: { id: string; number: string; total: number; status: string; invoiceDate: string; supplier: { name: string }; createdBy?: { fullName: string } | null }[];
  customersCount: number;
  suppliersCount: number;
  salesMonth?: { total: number; count: number };
  salesPrevMonth?: { total: number; count: number };
  purchasesMonth?: { total: number; count: number };
  purchasesPrevMonth?: { total: number; count: number };
  productCount?: number;
  warehouseCount?: number;
  receivables?: { count: number; amount: number };
  payables?: { count: number; amount: number };
};

type SaleRow = {
  id: string;
  invoiceDate: string;
  total: number;
  paidAmount: number;
  status: string;
  customer?: { name: string } | null;
  warehouse?: { name: string } | null;
  lines: { quantity: number; total: number; unitCost: number; product?: { name: string; categoryId?: string | null } | null }[];
};
type PurchaseRow = { id: string; invoiceDate: string; total: number; status: string };

const counted = (status: string) => status !== 'DRAFT' && status !== 'CANCELLED';

function growth(current = 0, previous = 0) {
  if (!previous) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

function dayKey(value: string | Date) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function lastDays(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (count - 1 - i));
    return dayKey(d);
  });
}

/** running total per day of a month, up to `days` */
function runningTotal(rows: SaleRow[], year: number, month: number, days: number) {
  const perDay = new Array<number>(days).fill(0);
  for (const row of rows) {
    const d = new Date(row.invoiceDate);
    if (counted(row.status) && d.getFullYear() === year && d.getMonth() === month && d.getDate() <= days) perDay[d.getDate() - 1] += row.total;
  }
  let sum = 0;
  return perDay.map((value) => (sum += value));
}

function periodTotals(sales: SaleRow[] | null, purchases: PurchaseRow[] | null, from: string, to: string) {
  const inRange = (row: { status: string; invoiceDate: string }) => {
    const key = dayKey(row.invoiceDate);
    return counted(row.status) && key >= from && key <= to;
  };
  const sold = sales?.filter(inRange);
  const total = sold?.reduce((s, r) => s + r.total, 0) ?? null;
  const cost = sold?.reduce((s, r) => s + r.lines.reduce((c, l) => c + l.quantity * (l.unitCost || 0), 0), 0) ?? 0;
  return {
    sales: total,
    purchases: purchases?.filter(inRange).reduce((s, r) => s + r.total, 0) ?? null,
    profit: total == null ? null : total - cost,
    count: sold?.length ?? null,
    average: total == null ? null : total / (sold!.length || 1),
  };
}

export function DashboardPage() {
  const { user } = useAuth();
  const { t, lang, label } = useI18n();
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState('');
  const [from, setFrom] = useState(todayIso);
  const [to, setTo] = useState(todayIso);
  // null = not loaded or not allowed for this role: show a dash, never a false zero
  const [salesRows, setSales] = useState<SaleRow[] | null>(null);
  const [purchaseRows, setPurchases] = useState<PurchaseRow[] | null>(null);
  const sales = useMemo(() => salesRows ?? [], [salesRows]);
  const purchases = useMemo(() => purchaseRows ?? [], [purchaseRows]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const role = user?.role || '';
  const finance = role === 'ADMIN' || role === 'ACCOUNTANT';
  const warehouse = role === 'ADMIN' || role === 'WAREHOUSE';

  useEffect(() => {
    api<Dash>('/dashboard').then(setData).catch((err) => setError(err instanceof Error ? err.message : 'تعذر تحميل اللوحة'));
    api<SaleRow[]>('/sales').then(setSales).catch(() => setSales(null));
    api<PurchaseRow[]>('/purchases').then(setPurchases).catch(() => setPurchases(null));
    api<{ id: string; name: string }[]>('/products/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  const insight = useMemo(() => {
    const days30 = lastDays(30);
    const salesByDay = new Map<string, number>();
    const countByDay = new Map<string, number>();
    const purchasesByDay = new Map<string, number>();
    const productRevenue = new Map<string, { value: number; qty: number }>();
    const customerRevenue = new Map<string, { value: number; count: number }>();
    const categoryRevenue = new Map<string, number>();
    const branchRevenue = new Map<string, number>();
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const since30 = new Date(days30[0]);
    let monthRevenue = 0;
    let monthCost = 0;
    let monthCount = 0;
    const aging = { red: { count: 0, amount: 0 }, yellow: { count: 0, amount: 0 }, green: { count: 0, amount: 0 } };

    let billed = 0;
    let collected = 0;

    for (const sale of sales) {
      if (!counted(sale.status)) continue;
      billed += sale.total;
      collected += Math.min(sale.paidAmount, sale.total);
      const key = dayKey(sale.invoiceDate);
      salesByDay.set(key, (salesByDay.get(key) || 0) + sale.total);
      countByDay.set(key, (countByDay.get(key) || 0) + 1);
      const date = new Date(sale.invoiceDate);
      if (date >= monthStart) {
        monthRevenue += sale.total;
        monthCount += 1;
        monthCost += sale.lines.reduce((s, l) => s + l.quantity * (l.unitCost || 0), 0);
      }
      const remaining = sale.total - sale.paidAmount;
      const tone = dueTone(sale.invoiceDate, remaining);
      if (tone !== 'clear') {
        aging[tone].count += 1;
        aging[tone].amount += remaining;
      }
      if (date < since30) continue;
      const customer = sale.customer?.name || 'عميل';
      const c = customerRevenue.get(customer) || { value: 0, count: 0 };
      customerRevenue.set(customer, { value: c.value + sale.total, count: c.count + 1 });
      const branch = sale.warehouse?.name || 'غير محدد';
      branchRevenue.set(branch, (branchRevenue.get(branch) || 0) + sale.total);
      for (const line of sale.lines) {
        const name = line.product?.name || 'صنف';
        const p = productRevenue.get(name) || { value: 0, qty: 0 };
        productRevenue.set(name, { value: p.value + line.total, qty: p.qty + line.quantity });
        const cat = categories.find((x) => x.id === line.product?.categoryId)?.name || 'بدون تصنيف';
        categoryRevenue.set(cat, (categoryRevenue.get(cat) || 0) + line.total);
      }
    }
    for (const purchase of purchases) {
      if (!counted(purchase.status)) continue;
      const key = dayKey(purchase.invoiceDate);
      purchasesByDay.set(key, (purchasesByDay.get(key) || 0) + purchase.total);
    }

    const sorted = <T,>(map: Map<string, T>, val: (v: T) => number) => [...map.entries()].sort((a, b) => val(b[1]) - val(a[1]));
    const cats = sorted(categoryRevenue, (v) => v);
    const topCats = cats.slice(0, 5);
    const otherCats = cats.slice(5).reduce((s, [, v]) => s + v, 0);

    return {
      labels: days30.map((d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`),
      salesSeries: days30.map((d) => salesByDay.get(d) || 0),
      purchaseSeries: days30.map((d) => purchasesByDay.get(d) || 0),
      countSeries: days30.map((d) => countByDay.get(d) || 0),
      monthRevenue,
      monthProfit: monthRevenue - monthCost,
      monthCount,
      revenue30: days30.reduce((s, d) => s + (salesByDay.get(d) || 0), 0),
      purchases30: days30.reduce((s, d) => s + (purchasesByDay.get(d) || 0), 0),
      topProducts: sorted(productRevenue, (v) => v.value).slice(0, 5).map(([label, v]) => ({ label, value: v.value, hint: `${formatQty(v.qty)} قطعة مباعة` })),
      topCustomers: sorted(customerRevenue, (v) => v.value).slice(0, 5).map(([label, v]) => ({ label, value: v.value, hint: `${formatQty(v.count)} فاتورة` })),
      branches: sorted(branchRevenue, (v) => v).map(([label, value]) => ({ label, value })),
      categories: [
        ...topCats.map(([label, value]) => ({ label, value })),
        ...(otherCats > 0 ? [{ label: lang === 'en' ? 'Other' : 'أخرى', value: otherCats }] : []),
      ],
      aging,
      collection: billed ? (collected / billed) * 100 : null,
    };
  }, [sales, purchases, categories, lang]);

  const activity = useMemo(() => {
    if (!data) return [];
    return [
      ...data.recentSales.map((row) => ({
        id: `s-${row.id}`, kind: 'sale' as const, title: `فاتورة مبيعات ${row.number}`, detail: row.customer.name,
        actor: row.createdBy?.fullName, at: row.invoiceDate, amount: row.total, status: row.status, to: '/sales',
      })),
      ...data.recentPurchases.map((row) => ({
        id: `p-${row.id}`, kind: 'purchase' as const, title: `فاتورة مشتريات ${row.number}`, detail: row.supplier.name,
        actor: row.createdBy?.fullName, at: row.invoiceDate, amount: row.total, status: row.status, to: '/purchases',
      })),
    ].sort((a, b) => +new Date(b.at) - +new Date(a.at));
  }, [data]);

  if (error) return <div className="section-rule"><Empty text="تعذر تحميل لوحة التحكم" hint={error} /></div>;
  if (!data) return <PageSkeleton />;

  const purchaseGrowth = growth(data.purchasesMonth?.total, data.purchasesPrevMonth?.total);
  const locale = lang === 'en' ? 'en-GB' : 'ar-EG';
  const now = new Date();
  const day = now.getDate();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastDaysInMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  const thisRun = runningTotal(sales, now.getFullYear(), now.getMonth(), day);
  // compare like with like: the same number of days last month
  const lastRun = runningTotal(sales, lastMonth.getFullYear(), lastMonth.getMonth(), Math.min(day, lastDaysInMonth));
  const monthTotal = thisRun.at(-1) ?? 0;
  const lastTotal = lastRun.at(-1) ?? 0;
  const change = lastTotal ? ((monthTotal - lastTotal) / lastTotal) * 100 : null;
  const avgInvoice = insight.monthCount ? insight.monthRevenue / insight.monthCount : 0;
  const period = periodTotals(salesRows, purchaseRows, from, to);
  const isToday = from === to && from === todayIso();
  const monthName = (d: Date) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(d);
  const en = lang === 'en';
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyAvg = monthTotal / day;
  const facts = [
    { label: isToday ? (en ? 'Sales today' : 'مبيعات اليوم') : t('salesPeriod'), value: period.sales },
    { label: isToday ? (en ? 'Purchases today' : 'مشتريات اليوم') : t('purchasesPeriod'), value: period.purchases },
    { label: t('grossProfit'), value: salesRows ? insight.monthProfit : null },
    { label: t('avgInvoice'), value: salesRows ? avgInvoice : null },
    { label: en ? 'Daily average' : 'متوسط البيع اليومي', value: salesRows ? dailyAvg : null },
    { label: en ? 'Month-end estimate' : 'المتوقع لنهاية الشهر', value: salesRows ? dailyAvg * daysInMonth : null },
  ];

  const overdue = insight.aging.red.count;
  const today = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' }).format(new Date());
  const actions = QUICK_ACTIONS.filter((item) => ['/sales', '/purchases', '/cash', '/products'].includes(item.to) && (user?.access ? !!user.access[item.page as keyof typeof user.access]?.view : canAccess(role, item.roles)));
  const owedTotal = insight.aging.red.amount + insight.aging.yellow.amount + insight.aging.green.amount;

  return (
    <div className="space-y-6">
      <div className="masthead">
        <div className="min-w-0">
          <h1 className="page-title">{t('dashboard')}</h1>
          <div className="text-sm text-muted">{today}</div>
          {actions.length > 0 && (
            <nav className="quick" aria-label={en ? 'Quick actions' : 'إجراءات سريعة'}>
              {actions.map((action) => {
                const Icon = NAV_ITEMS.find((item) => item.to === action.to)?.icon;
                return (
                <Link key={action.to} to={action.to}>{Icon && <Icon size={15} aria-hidden />}{label(action.label)}</Link>
              );
              })}
            </nav>
          )}
        </div>
        <DateRangeFilter from={from} to={to} onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
      </div>

      <div className="hero on-navy">
        <div className="min-w-0">
          <div className="text-muted">{en ? `${monthName(now)} sales` : `مبيعات ${monthName(now)}`}</div>
          <Figure value={salesRows ? monthTotal : (data.salesMonth?.total || 0)} className="hero-big" />
          {change != null && (
            <div className="mb-4 text-sm text-muted">
              <bdi className={`chip ${change < 0 ? 'is-bad' : ''}`}>{change > 0 ? '+' : ''}{formatPercent(change, 0)}</bdi>{' '}
              {en ? `vs the same days of ${monthName(lastMonth)}` : `عن نفس أيام ${monthName(lastMonth)}`}
            </div>
          )}
          <dl className="facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value == null ? '—' : <Figure value={fact.value} />}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="min-w-0 self-end">
          <TrendLines
            days={day}
            current={{ label: monthName(now), values: thisRun }}
            previous={{ label: monthName(lastMonth), values: lastRun }}
          />
        </div>
      </div>

      <div className="kpi-strip toned">
        <Link to={finance ? '/cash' : '/purchases'} className="kpi-cell tone-teal">
          <div className="kpi-label"><Wallet size={17} />{finance ? t('cashBalance') : t('monthPurchases')}</div>
          <div className="kpi-value"><Figure value={finance ? data.cashBalance : (data.purchasesMonth?.total || 0)} /></div>
          <div className="kpi-meta">{finance ? `${data.cashAccounts?.length || 0} ${t('accountsCount')}` : `${purchaseGrowth >= 0 ? '+' : ''}${formatPercent(purchaseGrowth, 0)} ${t('vsPrevMonth')}`}</div>
        </Link>
        <Link to="/sales" className="kpi-cell tone-coral">
          <div className="kpi-label"><Users size={17} />{t('receivables')}</div>
          <div className="kpi-value"><Figure value={owedTotal} /></div>
          <div className="kpi-meta">{formatQty(overdue)} {t('overdueInvoices')} · <bdi>{formatMoney(insight.aging.red.amount)}</bdi></div>
        </Link>
        <Link to="/purchases" className="kpi-cell tone-slate">
          <div className="kpi-label"><Truck size={17} />{t('payables')}</div>
          <div className="kpi-value"><Figure value={data.payables?.amount || 0} /></div>
          <div className="kpi-meta">{formatQty(data.payables?.count || 0)} {t('invoices')}</div>
        </Link>
        <Link to="/stock" className="kpi-cell tone-brass">
          <div className="kpi-label"><PackageMinus size={17} />{t('belowReorder')}</div>
          <div className="kpi-value"><Figure value={data.lowStock.length} qty /></div>
          <div className="kpi-meta">{formatQty(data.productCount ?? 0)} {t('products')}</div>
        </Link>
      </div>

      <div className="dash-row">
        <section className="sheet-block">
          <div className="dash-head">
            <div>
              <h2>{t('movement')}</h2>
              <div className="text-sm text-muted">{t('last30')}</div>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="flex items-center gap-2"><i className="legend-key bg-[var(--chart-1)]" />{t('sales')} <Figure value={insight.revenue30} /></span>
              <span className="flex items-center gap-2"><i className="legend-key bg-[var(--chart-2)]" />{t('purchases')} <Figure value={insight.purchases30} /></span>
            </div>
          </div>
          {insight.revenue30 + insight.purchases30 > 0 ? (
            <AreaChart
              labels={insight.labels}
              height={220}
              series={[
                { key: 'sales', label: t('sales'), color: 'var(--chart-1)', values: insight.salesSeries },
                { key: 'purchases', label: t('purchases'), color: 'var(--chart-2)', values: insight.purchaseSeries },
              ]}
            />
          ) : <Empty text={t('noMovement')} />}
        </section>
          {finance && (
            <section className="sheet-block">
              <div className="block-title"><span>{en ? 'Net position' : 'صافي المركز المالي'}</span></div>
              <Figure value={data.cashBalance + owedTotal - (data.payables?.amount || 0)} className="text-2xl" />
              <dl className="ledger-sum">
                <div><dt>{en ? 'Cash and banks' : 'الخزنة والبنوك'}</dt><dd className="money">{formatMoney(data.cashBalance)}</dd></div>
                <div><dt>{en ? '+ Receivables' : '+ مستحقات العملاء'}</dt><dd className="money">{formatMoney(owedTotal)}</dd></div>
                <div><dt>{en ? '− Payables' : '− ذمم الموردين'}</dt><dd className="money">{formatMoney(data.payables?.amount || 0)}</dd></div>
              </dl>
              {insight.collection != null && (
                <div className="meter">
                  <div><span>{en ? 'Collected from sales' : 'نسبة التحصيل من المبيعات'}</span><bdi className="num">{formatPercent(insight.collection, 0)}</bdi></div>
                  <progress max={100} value={insight.collection} aria-label={en ? 'Collected from sales' : 'نسبة التحصيل من المبيعات'} />
                </div>
              )}
            </section>
          )}
      </div>

      <div className="dash-row">
        <section className="sheet-block">
          <div className="dash-head">
            <h2>{t('recent')}</h2>
            <span className="flex gap-4"><Link to="/sales" className="more">{t('sales')}</Link><Link to="/purchases" className="more">{t('purchases')}</Link></span>
          </div>
          {activity.length === 0 ? <Empty text={t('noRecent')} /> : (
            <Table>
              <thead>
                <tr>
                  <Th>{en ? 'Party' : 'الطرف'}</Th>
                  <Th>{en ? 'Invoice' : 'الفاتورة'}</Th>
                  <Th>{en ? 'When' : 'التوقيت'}</Th>
                  <Th>{en ? 'Status' : 'الحالة'}</Th>
                  <AmountTh>{en ? 'Total' : 'الإجمالي'}</AmountTh>
                </tr>
              </thead>
              <tbody>
                {activity.slice(0, 7).map((item) => (
                  <tr key={item.id}>
                    <Td><span className="who"><span>{item.detail.slice(0, 1)}</span><b className="font-semibold">{item.detail}</b></span></Td>
                    <Td><Link to={item.to} className="hover:text-[var(--accent)]">{item.title}</Link></Td>
                    <Td className="text-muted">{formatRelative(item.at)}</Td>
                    <Td><StatusBadge status={item.status} /></Td>
                    <AmountTd>{formatMoney(item.amount)}</AmountTd>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </section>
          <section className="sheet-block">
            <div className="block-title">
              <span>{finance ? (en ? 'Accounts' : 'الحسابات والبنوك') : t('monthPurchases')}</span>
              {finance && <Link to="/cash" className="more">{data.cashAccounts?.length || 0} {t('accountsCount')}</Link>}
            </div>
            {finance ? (
              <>
                {(data.cashAccounts || []).slice(0, 4).map((account) => (
                  <Link key={account.id} to="/cash" className="row-link text-sm">
                    <span className="truncate">{account.name}</span>
                    <span className="money">{formatMoney(account.balance)}</span>
                  </Link>
                ))}
              </>
            ) : (
              <div className="text-sm text-muted">{purchaseGrowth >= 0 ? '+' : ''}{formatPercent(purchaseGrowth, 0)} {t('vsPrevMonth')}</div>
            )}
          </section>
      </div>

      <div className="quad">
          {(warehouse || finance || role === 'SALES') && (
            <section className="sheet-block">
              <div className="block-title">
                <span>{t('reorder')}</span>
                <Link to="/stock" className="more">{t('stock')}</Link>
              </div>
              {data.lowStock.length === 0 ? <Empty text={t('noReorder')} /> : (
                <div className="space-y-3.5">
                  {data.lowStock.slice(0, 6).map((row, index) => (
                    <div key={`${row.name}-${index}`}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-medium">{row.name}</span>
                        <span className={`num shrink-0 font-semibold ${row.quantity <= 0 ? 'text-[var(--bad)]' : 'text-[var(--warn)]'}`}>{formatQty(row.quantity)} / {formatQty(row.minStock)}</span>
                      </div>
                      <div className="text-sm text-muted">{row.warehouseName}</div>
                      <div className={`qty-bar ${row.quantity <= 0 ? 'is-low' : ''}`}><span style={{ width: `${Math.min(100, Math.max(3, (row.quantity / (row.minStock || 1)) * 100))}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        <section>
          <div className="block-title">
            <span>{t('topProducts')}</span>
            <Link to="/products" className="more">{t('allProducts')}</Link>
          </div>
          {insight.topProducts.length ? <BarList rows={insight.topProducts} /> : <Empty text={t('noSales')} />}
        </section>
        <section>
          <div className="block-title">
            <span>{t('topCustomers')}</span>
            <Link to="/customers" className="more">{t('allCustomers')} ({data.customersCount})</Link>
          </div>
          {insight.topCustomers.length ? <BarList rows={insight.topCustomers} /> : <Empty text={t('empty')} />}
        </section>
        <section>
          <div className="block-title">{t('salesByCategory')}</div>
          {insight.categories.length ? <BarList rows={insight.categories} /> : <Empty text={t('noSales')} />}
        </section>
      </div>

    </div>
  );
}
