import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertOctagon, CalendarRange, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { formatMoney, formatQty } from '../lib/api';

export function todayIso() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function DateRangeFilter({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const { t } = useI18n();
  function setFrom(value: string) {
    if (!value) return;
    onChange(value, to && value > to ? value : to);
  }
  function setTo(value: string) {
    if (!value) return;
    onChange(from && value < from ? value : from, value);
  }
  return (
    <div className="inline-flex h-13 max-w-full items-stretch overflow-hidden rounded-2xl bg-[var(--panel)] text-[var(--ink)]">
      <div className="grid place-items-center ps-4 pe-1 text-[var(--accent)] max-sm:hidden">
        <CalendarRange size={18} />
      </div>
      <label className="flex min-w-28 flex-col justify-center px-3">
        <span className="text-xs leading-4 text-[var(--muted)]">{t('fromDate')}</span>
        <input className="bg-transparent text-sm font-semibold text-[var(--ink)] outline-none" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
      </label>
      <div className="my-2.5 w-px bg-[var(--line)]" />
      <label className="flex min-w-32 flex-col justify-center px-3">
        <span className="text-xs leading-4 text-[var(--muted)]">{t('toDate')}</span>
        <input className="bg-transparent text-sm font-semibold text-[var(--ink)] outline-none" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
      </label>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  icon,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  const { label } = useI18n();
  return (
    <div className="masthead">
      <div className="min-w-0">
        <h1 className="page-title">{label(title)}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`panel ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && <span className="kpi-icon !grid"><Icon size={17} /></span>}
        <div className="min-w-0">
          <div className="font-display text-[1.05rem] font-semibold">{title}</div>
          {subtitle && <div className="text-sm text-muted">{subtitle}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  brand: { tile: 'bg-brand-50 text-brand-700', bar: 'bg-brand-600', ring: 'ring-brand-500' },
  sky: { tile: 'bg-sky-50 text-sky-600', bar: 'bg-sky-500', ring: 'ring-sky-500' },
  emerald: { tile: 'bg-emerald-50 text-emerald-600', bar: 'bg-emerald-500', ring: 'ring-emerald-500' },
  amber: { tile: 'bg-amber-50 text-amber-600', bar: 'bg-amber-500', ring: 'ring-amber-500' },
  rose: { tile: 'bg-rose-50 text-rose-600', bar: 'bg-rose-500', ring: 'ring-rose-500' },
  violet: { tile: 'bg-violet-50 text-violet-600', bar: 'bg-violet-500', ring: 'ring-violet-500' },
  slate: { tile: 'bg-slate-100 text-slate-600', bar: 'bg-slate-400', ring: 'ring-slate-400' },
};
export type Tone = keyof typeof TONES;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
  onClick,
  active,
  qty = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  onClick?: () => void;
  active?: boolean;
  qty?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="kpi-label">{label}</div>
          <div className="stat-value kpi-value truncate text-[var(--ink)]">{typeof value === 'number' ? <Figure value={value} qty={qty} /> : value}</div>
        </div>
        {Icon && <span className="kpi-icon"><Icon size={17} /></span>}
      </div>
      {hint && <div className="kpi-meta">{hint}</div>}
    </>
  );
  const cls = `kpi-cell relative block w-full text-start ${active ? 'is-on' : ''}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 }) {
  const map = { 2: 'cols-2', 3: 'cols-3', 4: '', 5: 'cols-5' };
  return <div className={`kpi-strip mb-4 ${map[cols]}`}>{children}</div>;
}

export function SegmentTabs<T extends string>({
  value,
  onChange,
  items,
  className = '',
}: {
  value: T;
  onChange: (value: T) => void;
  items: { id: T; label: string; count?: number }[];
  className?: string;
}) {
  return (
    <div className={`seg-tabs no-print ${className}`}>
      {items.map((item) => (
        <button key={item.id} type="button" className={`seg-tab ${value === item.id ? 'is-active' : ''}`} onClick={() => onChange(item.id)}>
          {item.label}
          {item.count !== undefined && <span className="seg-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'soft';
  size?: 'sm' | 'md' | 'lg';
}) {
  const styles = {
    primary: 'btn-primary',
    secondary: 'border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--panel-2)]',
    danger: 'bg-[#a83521] text-white hover:bg-[#86291a]',
    ghost: 'text-[var(--ink)] hover:bg-[var(--panel-2)]',
    soft: 'border border-[var(--line)] bg-[var(--panel-2)] text-[var(--ink)] hover:bg-[var(--accent-soft)]',
  };
  const sizes = { sm: 'h-9 px-3 text-sm', md: 'h-10 px-4 text-[0.92rem]', lg: 'h-12 px-6 text-base' };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-50 ${sizes[size]} ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

const CONTROL = 'w-full border border-[var(--line-strong)] bg-[var(--panel)] px-3 text-[0.92rem] text-[var(--ink)] outline-none transition-shadow focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_18%,transparent)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] disabled:bg-[var(--panel-2)] disabled:text-[var(--muted)]';

export function Input({ className = '', type, onWheel, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={`h-10 ${CONTROL} ${type === 'number' ? 'no-spinner' : ''} ${className}`}
      onWheel={(e) => {
        if (type === 'number') {
          (e.target as HTMLInputElement).blur();
        }
        onWheel?.(e);
      }}
      {...props}
    />
  );
}

/** رقم بدون أسهم/سكرول — القيمة الفارغة تظهر خانة فاضية */
export function NumberInput({
  value,
  onValueChange,
  className = '',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: number | '';
  onValueChange: (value: number | '') => void;
}) {
  return (
    <Input
      type="number"
      inputMode="decimal"
      className={`tabular-nums ${className}`}
      value={value === '' ? '' : value}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === '') onValueChange('');
        else onValueChange(Number(raw));
      }}
      {...props}
    />
  );
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`select-control h-10 cursor-pointer ${CONTROL} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <label className="mb-1.5 block text-sm font-medium text-[var(--ink)]">{children}</label>;
}

export function Field({
  label,
  icon,
  error,
  hint,
  warning,
  children,
}: {
  label: string;
  icon?: ReactNode;
  error?: string;
  hint?: string;
  warning?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className={`flex h-10 items-center gap-2 rounded-xl border bg-[var(--panel)] px-3 ${error ? 'border-[var(--bad)]' : warning ? 'border-[var(--warn)]' : 'border-[var(--line-strong)] focus-within:border-[var(--accent)]'}`}>
        {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
        <div className="min-w-0 flex-1 [&_input]:h-9 [&_input]:!shadow-none [&_input]:border-0 [&_input]:bg-transparent [&_input]:px-0 [&_input]:shadow-none [&_input]:ring-0 [&_select]:h-9 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-0 [&_select]:ring-0">
          {children}
        </div>
      </div>
      {error ? <p className="mt-1 text-xs font-medium text-rose-600">{error}</p> : warning ? <p className="mt-1 text-xs font-medium text-amber-700">{warning}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  DRAFT: { label: 'مسودة', cls: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
  CONFIRMED: { label: 'مؤكدة', cls: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500' },
  PARTIAL: { label: 'جزئي', cls: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  PAID: { label: 'مدفوعة', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  CANCELLED: { label: 'ملغاة', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
  OPEN: { label: 'مفتوح', cls: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  CONVERTED: { label: 'تم التحويل', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] || { label: status, cls: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' };
  return (
    <span className={`status-${status} inline-flex items-center gap-1.5 whitespace-nowrap text-[0.82rem]`}>
      <span className={`status-dot ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: Tone }) {
  const cls = {
    brand: 'bg-brand-50 text-brand-700 ring-brand-200', sky: 'bg-sky-50 text-sky-700 ring-sky-200',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200', amber: 'bg-amber-50 text-amber-700 ring-amber-200',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200', violet: 'bg-violet-50 text-violet-700 ring-violet-200',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[0.8rem] font-semibold ${cls}`}>{children}</span>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="table-shell overflow-auto border border-[var(--line)] bg-[var(--panel)]">
      <table className="data-table min-w-full text-[0.855rem] text-[var(--ink)]">{children}</table>
    </div>
  );
}

export function Th({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <th className={`whitespace-nowrap px-2 py-2.5 text-start ${className}`}>
      {children}
    </th>
  );
}

export function Td({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <td className={`border-t border-[var(--line)] px-2 py-2 align-middle ${className}`}>{children}</td>;
}

/** رأس عمود مبالغ: محاذاة يسار + أرقام متساوية العرض */
export function AmountTh({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <Th className={`num text-end ${className}`}>{children}</Th>;
}

/** خلية مبلغ: أرقام جدولية ومحاذاة للمقارنة */
export function AmountTd({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <Td className={`money text-end ${children === '0.00' ? 'is-zero' : ''} ${className}`}>
      <span className="money" dir="ltr">{children}</span>
    </Td>
  );
}

export function Figure({ value, qty = false, className = '' }: { value: number; qty?: boolean; className?: string }) {
  const text = qty ? formatQty(value) : formatMoney(value);
  const [whole, frac] = text.split('.');
  return (
    <span className={`figure ${className}`} dir="ltr">
      <span className="figure-whole">{whole}</span>
      {frac ? <span className="figure-frac">.{frac}</span> : null}
    </span>
  );
}

export function Money({ value, className = '' }: { value: number; className?: string }) {
  return <span className={`money ${className}`} dir="ltr">{formatMoney(value)}</span>;
}

export function Qty({ value, unit, className = '' }: { value: number; unit?: string; className?: string }) {
  return (
    <span className={`qty ${className}`} dir="ltr">
      {formatQty(value)}
      {unit ? <span className="ms-1 text-[11px] font-normal text-muted">{unit}</span> : null}
    </span>
  );
}

export function Empty({ text = 'لا توجد بيانات', hint, action }: { text?: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center px-3 py-9 text-center">
      <div className="mt-3 font-display font-semibold">{text}</div>
      {hint && <div className="mt-1 max-w-sm text-sm leading-6 text-muted">{hint}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ text = 'حدث خطأ أثناء التحميل', hint, onRetry }: { text?: string; hint?: string; onRetry?: () => void }) {
  return (
    <div className="grid place-items-center px-4 py-14 text-center">
      <AlertOctagon size={34} className="mb-3 text-[var(--bad)]" />
      <div className="font-display font-semibold">{text}</div>
      {hint && <div className="mt-1 max-w-sm text-sm leading-6 text-muted">{hint}</div>}
      {onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}><RotateCcw size={13} /> إعادة المحاولة</Button>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-[var(--panel)]">
      <div className="skeleton h-11 rounded-none" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 border-t border-slate-100 px-4 py-3.5">
          <div className="skeleton h-4 flex-[2] rounded" />
          <div className="skeleton h-4 flex-1 rounded" />
          <div className="skeleton h-4 flex-1 rounded" />
          <div className="skeleton h-4 w-16 rounded" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="space-y-2">
          <div className="skeleton h-6 w-48" />
          <div className="skeleton h-3 w-64" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <div key={index} className="skeleton h-20" />)}
      </div>
      <TableSkeleton />
    </div>
  );
}

export function Pager({
  page,
  pages,
  total,
  from,
  to,
  onPage,
  pageSize,
  onPageSize,
}: {
  page: number;
  pages: number;
  total: number;
  from: number;
  to: number;
  onPage: (page: number) => void;
  pageSize?: number;
  onPageSize?: (size: number) => void;
}) {
  if (total === 0) return null;
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, index) => start + index).filter((number) => number >= 1 && number <= pages);
  const btn = 'grid h-9 min-w-9 place-items-center rounded-[10px] px-2 text-sm font-medium';
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
      <span className="text-muted">
        عرض <b className="tabular-nums text-[var(--ink)]">{from}–{to}</b> من <b className="tabular-nums text-[var(--ink)]">{total}</b>
      </span>
      <div className="flex items-center gap-1">
        <button type="button" className={`${btn} text-[var(--muted)] hover:bg-[var(--panel-2)] disabled:opacity-30`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="السابق"><ChevronRight size={18} className="ltr:rotate-180" /></button>
        {numbers.map((number) => (
          <button key={number} type="button" className={`${btn} ${number === page ? 'bg-[var(--charcoal)] text-white' : 'text-[var(--ink)] hover:bg-[var(--panel-2)]'}`} onClick={() => onPage(number)}>{number}</button>
        ))}
        <button type="button" className={`${btn} text-[var(--muted)] hover:bg-[var(--panel-2)] disabled:opacity-30`} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="التالي"><ChevronLeft size={18} className="ltr:rotate-180" /></button>
      </div>
      {onPageSize && (
        <label className="flex items-center gap-2 text-muted">
          صفوف
          <select className="select-control h-8 border border-[var(--line)] bg-[var(--panel)] px-2 text-sm text-[var(--ink)]" value={pageSize} onChange={(event) => onPageSize(Number(event.target.value))}>
            {[5, 10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  onSearch,
  placeholder = 'بحث...',
  className = 'w-56',
}: {
  value: string;
  onChange: (v: string) => void;
  onSearch?: () => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Input
      className={className}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && onSearch?.()}
    />
  );
}

export function PrintHeader({
  title,
  subtitle,
  global = false,
}: {
  title: string;
  subtitle?: string;
  /** الترويسة العامة: تختفي لو الصفحة ليها ترويسة خاصة */
  global?: boolean;
}) {
  const [company, setCompany] = useState({ name: 'نظام AK Tech لإدارة المخازن', logo: '/brand-mark.png' });
  useEffect(() => {
    let alive = true;
    import('../lib/company').then(({ companyLogoUrl, loadCompanyProfile }) => {
      loadCompanyProfile().then((profile) => {
        if (!alive) return;
        setCompany({
          name: profile.companyName,
          logo: profile.hasLogo ? companyLogoUrl(profile.logoVersion) : '/brand-mark.png',
        });
      });
    });
    return () => { alive = false; };
  }, []);
  return (
    <div className={`print-header ${global ? 'is-global' : 'is-page'} mb-6 hidden border-b border-[#111c35] pb-4 print:flex print:items-center print:justify-between`}>
      <div className="flex items-center gap-3">
        <img src={company.logo} alt={company.name} className="h-16 w-16 object-contain" />
        <div>
          <div className="text-xl font-semibold text-[#111c35]">{company.name}</div>
          <div className="text-sm text-[#626b80]">{title}</div>
          {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
        </div>
      </div>
      <div className="text-left text-xs text-slate-500">
        {new Intl.DateTimeFormat(document.documentElement.lang === 'en' ? 'en-GB' : 'ar-EG', { dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'latn' }).format(new Date())}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop fixed inset-0 z-50 grid place-items-center bg-[#0a1122]/60 p-4 max-sm:items-end max-sm:p-0">
      <div
        className={`print-sheet modal-panel flex max-h-[90vh] w-full flex-col overflow-hidden rounded-lg bg-[var(--panel)] max-sm:rounded-b-none ${wide ? 'max-w-4xl' : 'max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head on-navy no-print flex shrink-0 items-center justify-between gap-3 px-6 py-4">
          <h2 className="truncate text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-black/10" aria-label="إغلاق">
            <X size={20} />
          </button>
        </div>
        <div className="modal-body min-h-0 flex-1 overflow-y-auto p-6 max-sm:p-4">{children}</div>
      </div>
    </div>
  );
}
