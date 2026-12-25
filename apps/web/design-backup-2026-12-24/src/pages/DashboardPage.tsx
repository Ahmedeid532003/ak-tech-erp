import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight, ArrowUpRight,
} from 'lucide-react';
import { api, formatDate, formatPercent, formatRelative, formatQty } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { QUICK_ACTIONS, canAccess } from '../lib/nav';
import { dueTone } from '../lib/due';
import { DateRangeFilter, Empty, Figure, PageSkeleton, StatusBadge, todayIso } from '../components/ui';
import { AreaChart, BarList } from '../components/charts';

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

const PALETTE = ['#80d8cf', '#a6c5c0', '#1d7a74', '#20242a', '#3eaaa2', '#b42318', '#66707a', '#e1f0ea'];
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

export function DashboardPage() {
  const { user } = useAuth();
  const { t, lang, label } = useI18n();
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState('');
  const [from, setFrom] = useState(todayIso);
  const [to, setTo] = useState(todayIso);
  const [overview, setOverview] = useState<{ sales: { total: number; count: number }; purchases: { total: number; count: number } } | null>(null);
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const role = user?.role || '';
  const finance = role === 'ADMIN' || role === 'ACCOUNTANT';
  const warehouse = role === 'ADMIN' || role === 'WAREHOUSE';

  useEffect(() => {
    api<Dash>('/dashboard').then(setData).catch((err) => setError(err instanceof Error ? err.message : 'تعذر تحميل اللوحة'));
    api<SaleRow[]>('/sales').then(setSales).catch(() => setSales([]));
    api<PurchaseRow[]>('/purchases').then(setPurchases).catch(() => setPurchases([]));
    api<{ id: string; name: string }[]>('/products/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    api<NonNullable<typeof overview>>(`/ops/overview?from=${from}&to=${to}`).then(setOverview).catch(() => setOverview(null));
  }, [from, to]);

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

    for (const sale of sales) {
      if (!counted(sale.status)) continue;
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
    const topCats = cats.slice(0, 6);
    const otherCats = cats.slice(6).reduce((s, [, v]) => s + v, 0);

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
      slices: [
        ...topCats.map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] })),
        ...(otherCats > 0 ? [{ label: 'أخرى', value: otherCats, color: '#cbd5e1' }] : []),
      ],
      aging,
    };
  }, [sales, purchases, categories]);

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

  const salesGrowth = growth(data.salesMonth?.total, data.salesPrevMonth?.total);
  const purchaseGrowth = growth(data.purchasesMonth?.total, data.purchasesPrevMonth?.total);
  const actions = QUICK_ACTIONS.filter((item) => canAccess(role, item.roles));
  const sameDay = from === to;
  const isToday = sameDay && from === todayIso();
  const salesTotal = overview?.sales.total ?? data.salesToday.total;
  const purchaseTotal = overview?.purchases.total ?? data.purchasesToday.total;
  const salesCount = overview?.sales.count ?? data.salesToday.count;
  const purchaseCount = overview?.purchases.count ?? data.purchasesToday.count;
  const periodHint = isToday ? (lang === 'en' ? 'Today' : 'اليوم') : sameDay ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
  const margin = insight.monthRevenue ? (insight.monthProfit / insight.monthRevenue) * 100 : 0;
  const avgInvoice = insight.monthCount ? insight.monthRevenue / insight.monthCount : 0;
  const locale = lang === 'en' ? 'en-GB' : 'ar-EG';

  const stats = [
    { label: isToday ? (lang === 'en' ? 'Sales today' : 'مبيعات اليوم') : t('salesPeriod'), value: salesTotal, money: true, sub: `${salesCount} ${t('invoices')} · ${periodHint}`, to: '/sales' },
    { label: isToday ? (lang === 'en' ? 'Purchases today' : 'مشتريات اليوم') : t('purchasesPeriod'), value: purchaseTotal, money: true, sub: `${purchaseCount} ${t('invoices')} · ${periodHint}`, to: '/purchases' },
    finance
      ? { label: t('cashBalance'), value: data.cashBalance, money: true, sub: `${data.cashAccounts?.length || 0}`, to: '/cash' }
      : { label: t('products'), value: data.productCount ?? 0, money: false, sub: `${data.warehouseCount ?? 0}`, to: '/products' },
    { label: t('customers'), value: data.customersCount, money: false, sub: `${data.suppliersCount} ${t('suppliers')}`, to: '/customers' },
  ];

  const overdue = insight.aging.red.count;
  const today = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' }).format(new Date());

  const hero = stats[finance ? 2 : 0];
  const satellites = stats.filter((item) => item.label !== hero.label);

  return (
    <div className="space-y-4">
      <div className="masthead">
        <div>
          <h1 className="page-title">{t('dashboard')}</h1>
          <span className="title-rule" aria-hidden />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            <span>{today}</span>
            <span>{t('overdueInvoices')} <b className="num text-[var(--ink)]">{overdue}</b></span>
            <span>{t('belowReorder')} <b className="num text-[var(--ink)]">{data.lowStock.length}</b></span>
          </div>
        </div>
        <DateRangeFilter from={from} to={to} onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
      </div>

      <section className="board">
        <div className="board-hero">
          <Link to={hero.to} className="block">
            <div className="kpi-label">{hero.label}</div>
            <div className="mt-3">
              {hero.money ? <Figure value={hero.value} className="figure-lg" /> : <Figure value={hero.value} qty className="figure-lg" />}
            </div>
            <div className="hero-rule" />
            <div className="kpi-meta mt-3">{hero.sub}</div>
          </Link>
          {actions.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/80">
              {actions.slice(0, 4).map((item) => (
                <Link key={item.to} to={item.to} className="hover:text-white">{label(item.label)}</Link>
              ))}
            </div>
          )}
        </div>
        <div className="board-side">
          {satellites.map((item) => (
            <Link key={item.label} to={item.to} className="measure">
              <div>
                <div className="kpi-label">{item.label}</div>
                <div className="kpi-meta">{item.sub}</div>
              </div>
              {item.money ? <Figure value={item.value} /> : <Figure value={item.value} qty />}
            </Link>
          ))}
        </div>
      </section>

      <div className="kpi-strip mb-1">
        <div className="kpi-cell">
          <div className="kpi-label">{t('monthSales')}</div>
          <div className="mt-2"><Figure value={data.salesMonth?.total || 0} className="figure-md" /></div>
          <div className="kpi-meta flex items-center gap-1">
            {salesGrowth >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {formatPercent(Math.abs(salesGrowth), 0)} {t('vsPrevMonth')}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">{t('grossProfit')}</div>
          <div className="mt-2"><Figure value={insight.monthProfit} className="figure-md" /></div>
          <div className="kpi-meta">{t('margin')} {formatPercent(margin)}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">{t('avgInvoice')}</div>
          <div className="mt-2"><Figure value={avgInvoice} className="figure-md" /></div>
          <div className="kpi-meta">{formatQty(insight.monthCount)} {t('invoices')}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">{finance ? t('payables') : t('monthPurchases')}</div>
          <div className="mt-2"><Figure value={finance ? (data.payables?.amount || 0) : (data.purchasesMonth?.total || 0)} className="figure-md" /></div>
          <div className="kpi-meta">{purchaseGrowth >= 0 ? '+' : ''}{formatPercent(purchaseGrowth, 0)}</div>
        </div>
      </div>

      <section className="sheet-block">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-sm font-semibold">{t('movement')}</div>
            <div className="text-xs text-muted">{t('last30')}</div>
          </div>
          <div className="flex gap-6 text-xs">
            <div>
              <div className="text-muted">{t('sales')}</div>
              <Figure value={insight.revenue30} />
            </div>
            <div>
              <div className="text-muted">{t('purchases')}</div>
              <Figure value={insight.purchases30} />
            </div>
          </div>
        </div>
        {insight.revenue30 + insight.purchases30 > 0 ? (
          <AreaChart
            labels={insight.labels}
            series={[
                { key: 'sales', label: t('sales'), color: '#1d7a74', values: insight.salesSeries },
                { key: 'purchases', label: t('purchases'), color: '#20242a', values: insight.purchaseSeries },
            ]}
          />
        ) : <Empty text={t('noMovement')} />}
      </section>

      <div className="desk-grid">
        <section className="section-rule p-4">
          <div className="block-title">{t('salesByCategory')}</div>
          {insight.slices.length ? (
            <div className="space-y-2">
              {insight.slices.map((slice) => {
                const total = insight.slices.reduce((sum, row) => sum + row.value, 0) || 1;
                return (
                  <div key={slice.label} className="grid grid-cols-[minmax(0,1fr)_7rem_3.5rem] items-center gap-3 text-sm">
                    <span className="truncate">{slice.label}</span>
                    <div className="h-1 bg-[var(--panel-2)]">
                      <div className="h-full bg-[var(--accent)]" style={{ width: `${Math.max(4, (slice.value / total) * 100)}%` }} />
                    </div>
                    <span className="pct text-end text-xs">{formatPercent((slice.value / total) * 100, 0)}</span>
                  </div>
                );
              })}
            </div>
          ) : <Empty text={t('noSales')} />}
        </section>
        <section className="section-rule p-4">
          <div className="block-title">{t('receivables')}</div>
          <div className="mb-3 text-xs text-muted">{t('dueRule')}</div>
          <div className="divide-y divide-[var(--line)]">
            {([
              ['red', t('overdue')],
              ['yellow', t('dueSoon')],
              ['green', t('dueLater')],
            ] as const).map(([tone, rowLabel]) => (
              <Link key={tone} to="/sales" className="flex items-center justify-between py-2.5 hover:bg-[var(--ice-soft)]">
                <span className="flex items-center gap-2 text-sm"><span className={`h-2 w-2 ${tone === 'red' ? 'bg-[#b42318]' : tone === 'yellow' ? 'bg-[#8a5a12]' : 'bg-[#1d7a52]'}`} />{rowLabel}</span>
                <span className="text-end">
                  <Figure value={insight.aging[tone].amount} />
                  <span className="mt-0.5 block text-[11px] text-muted">{insight.aging[tone].count} {t('invoices')}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="desk-grid">
        <section className="section-rule p-4">
          <div className="block-title">
            <span>{t('topProducts')}</span>
            <Link to="/products" className="text-xs font-medium text-[var(--accent)]">{t('allProducts')}</Link>
          </div>
          {insight.topProducts.length ? <BarList rows={insight.topProducts} /> : <Empty text={t('noSales')} />}
        </section>
        <section className="section-rule p-4">
          <div className="block-title">
            <span>{t('topCustomers')}</span>
            <Link to="/customers" className="text-xs font-medium text-[var(--accent)]">{t('allCustomers')}</Link>
          </div>
          {insight.topCustomers.length ? <BarList rows={insight.topCustomers} color="#a6c5c0" /> : <Empty text={t('empty')} />}
        </section>
      </div>

      <div className="desk-grid desk-grid-3">
        {finance && (data.cashAccounts?.length || 0) > 0 && (
          <section className="section-rule p-4">
            <div className="block-title">
              <span>{t('cashAccounts')}</span>
              <Link to="/cash" className="text-xs font-medium text-[var(--accent)]">{t('cash')}</Link>
            </div>
            <div className="divide-y divide-[var(--line)]">
              {data.cashAccounts!.map((acc) => (
                <div key={acc.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="text-sm">{acc.name}</div>
                    <div className="ledger-code">{acc.code}</div>
                  </div>
                  <Figure value={acc.balance} />
                </div>
              ))}
            </div>
          </section>
        )}

        {(warehouse || finance || role === 'SALES') && (
          <section className="section-rule p-4">
            <div className="block-title">
              <span>{t('reorder')}</span>
              <Link to="/stock" className="text-xs font-medium text-[var(--accent)]">{t('stock')}</Link>
            </div>
            {data.lowStock.length === 0 ? <Empty text={t('noReorder')} /> : (
              <div className="divide-y divide-[var(--line)]">
                {data.lowStock.slice(0, 7).map((row, index) => (
                  <div key={`${row.name}-${index}`} className="py-2">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{row.name}</span>
                      <span className={`num shrink-0 font-medium ${row.quantity <= 0 ? 'text-[#9d2f2f]' : 'text-[#8a5a12]'}`}>{formatQty(row.quantity)} / {formatQty(row.minStock)}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">{row.warehouseName}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="section-rule p-4">
          <div className="block-title">{t('recent')}</div>
          {activity.length === 0 ? <Empty text={t('noRecent')} /> : (
            <div className="divide-y divide-[var(--line)]">
              {activity.slice(0, 7).map((item) => (
                <div key={item.id} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to={item.to} className="text-sm hover:text-[var(--accent)]">{item.title}</Link>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted">
                    <span>{item.detail}{item.actor ? ` · ${item.actor}` : ''} · {formatRelative(item.at)}</span>
                    <Figure value={item.amount} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
