import { useEffect, useId, useRef, useState } from 'react';
import { formatMoney, formatPercent, formatQty } from '../lib/api';

export function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = origin + (target - origin) * eased;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

export function CountMoney({ value }: { value: number }) {
  return <>{formatMoney(value)}</>;
}

export function CountNumber({ value }: { value: number }) {
  return <>{formatQty(Math.round(value))}</>;
}

function smoothPath(points: [number, number][]) {
  if (!points.length) return '';
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

export function Sparkline({ values, className = 'text-brand-600' }: { values: number[]; className?: string }) {
  const id = useId().replace(/:/g, '');
  const w = 120;
  const h = 36;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [values.length > 1 ? (i / (values.length - 1)) * w : w / 2, h - 3 - (v / max) * (h - 8)] as [number, number]);
  const line = smoothPath(pts);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`h-9 w-28 ${className}`} preserveAspectRatio="none" aria-hidden>
      {pts.length > 1 && <path d={`${line} L ${w} ${h} L 0 ${h} Z`} fill="currentColor" fillOpacity="0.07" />}
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type Series = { key: string; label: string; color: string; values: number[] };

export function AreaChart({ labels, series, height = 240 }: { labels: string[]; series: Series[]; height?: number }) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const w = 1000;
  const h = 300;
  const n = labels.length;
  const rawMax = Math.max(1, ...series.flatMap((s) => s.values));
  const step = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const max = Math.ceil(rawMax / step) * step;
  const band = w / Math.max(1, n);
  const x = (i: number) => band * (i + 0.5);
  const bar = (band * 0.76) / Math.max(1, series.length);
  const y = (v: number) => h - (v / max) * (h - 16);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const labelEvery = Math.max(1, Math.ceil(n / 8));

  return (
    <div className="relative" dir="ltr">
      <div className="flex gap-2">
        <div className="flex flex-col justify-between pb-6 text-xs text-muted" style={{ height }}>
          {[...ticks].reverse().map((t) => <span key={t} className="num">{t >= 1000 ? `${formatQty(Math.round(t / 1000))}k` : formatQty(Math.round(t))}</span>)}
        </div>
        <div className="relative min-w-0 flex-1">
          <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="reveal-x w-full overflow-visible" style={{ height: height - 24 }}>
            {ticks.map((t) => (
              <line key={t} x1="0" x2={w} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-[var(--line)]" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {hover !== null && <rect x={x(hover) - band / 2} y="0" width={band} height={h} fill="currentColor" className="text-[var(--muted)]" fillOpacity="0.12" />}
            {series.map((s, j) => s.values.map((v, i) => v > 0 && (
              <rect key={s.key + i} x={x(i) - band * 0.38 + j * bar} y={Math.min(y(v), h - 2)} width={bar * 0.9} height={Math.max(2, h - y(v))} fill={s.color} />
            )))}
          </svg>
          <div className="absolute inset-0 flex" style={{ height: height - 24 }} onMouseLeave={() => setHover(null)}>
            {labels.map((label, i) => (
              <div key={label + i} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
            ))}
          </div>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 min-w-40 -translate-x-1/2 rounded-xl bg-[var(--panel)] p-3 shadow-[0_0_0_1px_var(--line),0_16px_36px_-18px_rgba(17,28,53,.5)] text-right text-xs"
              style={{ left: `${Math.min(88, Math.max(12, (x(hover) / w) * 100))}%` }}
              dir="rtl"
            >
              <div className="mb-1.5 font-bold text-slate-800">{labels[hover]}</div>
              {series.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-4 py-0.5">
                  <span className="flex items-center gap-1.5 text-muted"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
                  <span className="font-bold text-slate-800">{formatMoney(s.values[hover])}</span>
                </div>
              ))}
            </div>
          )}
          <div className="relative mt-2 h-4 text-xs leading-4 text-muted">
            {labels.map((label, i) => {
              const last = i === n - 1;
              if (!last && (i % labelEvery !== 0 || n - 1 - i < labelEvery * 0.75)) return null;
              const shift = n === 1 ? '-50%' : i === 0 ? '0' : last ? '-100%' : '-50%';
              return <span key={label + i} className="absolute whitespace-nowrap" style={{ left: `${(x(i) / w) * 100}%`, transform: `translateX(${shift})` }}>{label}</span>;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

type Trend = { label: string; values: number[] };

/** this month's running total against last month's, day by day */
export function TrendLines({ days, current, previous, height = 200 }: { days: number; current: Trend; previous: Trend; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const w = 1000;
  const max = Math.max(1, ...current.values, ...previous.values);
  const x = (i: number) => (days > 1 ? (i / (days - 1)) * w : w / 2);
  const line = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${height - 8 - (v / max) * (height - 16)}`).join(' ');
  const shown = hover ?? days - 1;
  return (
    <div>
      <div className="mb-2 flex flex-wrap justify-end gap-x-5 text-xs text-muted">
        {[current, previous].map((series, i) => (
          <span key={series.label} className="flex items-center gap-2">
            <i className="inline-block h-0.5 w-4" style={{ background: i ? '#a9b4cf' : 'var(--chart-1)' }} />
            {series.label}
            <span className="money text-[var(--ink)]">{formatMoney(series.values[Math.min(shown, series.values.length - 1)] ?? 0)}</span>
          </span>
        ))}
      </div>
      <div dir="ltr">
        <div className="relative">
          <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
            {[0, 1, 2, 3].map((k) => (
              <line key={k} x1="0" x2={w} y1={8 + (k * (height - 16)) / 3} y2={8 + (k * (height - 16)) / 3} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={line(previous.values)} fill="none" stroke="#a9b4cf" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
            <path d={line(current.values)} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={height} stroke="var(--muted)" vectorEffect="non-scaling-stroke" />}
          </svg>
          <div className="absolute inset-0 flex" onMouseLeave={() => setHover(null)}>
            {Array.from({ length: days }, (_, i) => <div key={i} className="h-full flex-1" onMouseEnter={() => setHover(i)} />)}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span className="num">1</span>
          <span className="num">{hover !== null ? hover + 1 : ''}</span>
          <span className="num">{days}</span>
        </div>
      </div>
    </div>
  );
}

export type Slice = { label: string; value: number; color: string };

export function Donut({ slices, centerLabel, centerValue }: { slices: Slice[]; centerLabel: string; centerValue: string }) {
  const [active, setActive] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const r = 70;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const shown = active !== null ? slices[active] : null;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative h-48 w-48 shrink-0">
        <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
          <circle cx="90" cy="90" r={r} fill="none" stroke="currentColor" className="text-slate-100" strokeWidth="22" />
          {slices.map((s, i) => {
            const len = (s.value / total) * c;
            const el = (
              <circle
                key={s.label}
                cx="90" cy="90" r={r} fill="none" stroke={s.color}
                strokeWidth={active === i ? 28 : 22}
                strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                strokeDashoffset={-offset}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[11px] text-muted">{shown ? shown.label : centerLabel}</div>
            <div className="money text-lg">{shown ? formatPercent((shown.value / total) * 100, 0) : centerValue}</div>
          </div>
        </div>
      </div>
      <div className="w-full space-y-2">
        {slices.map((s, i) => (
          <div
            key={s.label}
            className={`flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition ${active === i ? 'bg-slate-50' : ''}`}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="truncate text-slate-700">{s.label}</span>
            </span>
            <span className="pct shrink-0 text-xs">{formatPercent((s.value / total) * 100, 0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BarList({ rows, color = 'var(--chart-1)', format = formatMoney }: {
  rows: { label: string; value: number; hint?: string }[];
  color?: string;
  format?: (v: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const fill = color.startsWith('#') || color.startsWith('var(') ? color : 'var(--chart-1)';
  return (
    <div className="space-y-2.5">
      {rows.map((row, i) => (
        <div key={row.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="w-4 shrink-0 text-sm tabular-nums text-muted">{i + 1}</span>
              <span className="truncate">{row.label}</span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{format(row.value)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-[var(--panel-2)]">
            <div className="h-full rounded" style={{ width: `${Math.max(4, (row.value / max) * 100)}%`, background: fill }} />
          </div>
          {row.hint && <div className="mt-1 text-xs text-muted">{row.hint}</div>}
        </div>
      ))}
    </div>
  );
}
