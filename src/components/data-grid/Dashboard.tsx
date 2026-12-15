import * as React from 'react';
import { GripVertical, Trash2, ArrowLeft, ArrowRight, ChevronsLeftRight } from 'lucide-react';

type Row = Record<string, unknown>;
type Item = { originalRow: Row };
type Column = { field: string; headerText?: string; filterType?: string };
export type Slice = { field?: string; value?: string; date?: string; from?: string; to?: string };
const label = (v: unknown) => (v == null || v === '' ? '(Blank)' : String(v));
const day = (v: unknown) =>
  v instanceof Date && Number.isFinite(+v) ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
export function matches(row: Row, s: Slice) {
  if (s.field && s.value && label(row[s.field]) !== s.value) return false;
  if (!s.date || (!s.from && !s.to)) return true;
  const d = day(row[s.date]);
  return /^\d{4}-\d\d-\d\d$/.test(d) && (!s.from || d >= s.from) && (!s.to || d <= s.to);
}

const ops = ['Count', 'Sum', 'Average', 'Min', 'Max'];
const kinds = ['KPI', 'Bars', 'Trend'];
type Widget = { kind: string; op: string; metric: string; group: string; wide: boolean };
function aggregate(rows: Item[], w: Widget) {
  if (w.op === 'Count') return rows.length;
  let sum = 0,
    n = 0,
    min = Infinity,
    max = -Infinity;
  for (const { originalRow } of rows) {
    const x = originalRow[w.metric];
    if (typeof x !== 'number' || !Number.isFinite(x)) continue;
    n++;
    sum += x;
    min = Math.min(min, x);
    max = Math.max(max, x);
  }
  return !n ? null : w.op === 'Average' ? sum / n : w.op === 'Min' ? min : w.op === 'Max' ? max : sum;
}
const fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const show = (n: number | null) => (n === null ? '—' : fmt.format(n));
function previous(s: Slice) {
  if (!s.date || !s.from || !s.to || s.from > s.to) return;
  const start = Date.parse(s.from),
    end = Date.parse(s.to);
  if (!Number.isFinite(start + end)) return;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return { ...s, from: iso(start - (end - start) - 86400000), to: iso(start - 86400000) };
}
const control = 'rounded-md border bg-background px-2 py-1 text-xs hover:bg-muted disabled:opacity-40';
function Chart({
  rows,
  w,
  slice,
  pick,
}: {
  rows: Item[];
  w: Widget;
  slice: Slice;
  pick: (v: string) => void;
}) {
  const groups = new Map<string, Item[]>();
  for (const r of rows) {
    const k = label(r.originalRow[w.group]);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const trend = w.kind === 'Trend';
  const points = Array.from(groups, ([key, list]) => ({ key, n: aggregate(list, w) })).filter(
    (p): p is { key: string; n: number } => p.n !== null,
  );
  points.sort((a, b) => (trend ? a.key.localeCompare(b.key, undefined, { numeric: true }) : b.n - a.n));
  if (!points.length) return <p className="py-6 text-sm">No values</p>;
  const low = points.reduce((a, p) => Math.min(a, p.n), 0),
    high = points.reduce((a, p) => Math.max(a, p.n), 0);
  const pct = (n: number) => (100 * (n - low)) / (high - low || 1);
  const active = (k: string) => slice.field === w.group && slice.value === k;
  if (trend) {
    const x = (i: number) => (points.length === 1 ? 50 : 3 + (94 * i) / (points.length - 1));
    const y = (n: number) => 92 - 0.84 * pct(n);
    return (
      <div className="overflow-auto">
        <div className="relative h-40" style={{ minWidth: points.length * 56 }}>
          <svg className="absolute h-28 w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline
              fill="none"
              stroke="currentColor"
              className="text-teal-600"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              points={points.map((p, i) => x(i) + ',' + y(p.n)).join(' ')}
            />
          </svg>
          <div className="relative h-28">
            {points.map(({ key, n }, i) => (
              <button
                type="button"
                key={key}
                title={key + ' · ' + show(n)}
                aria-pressed={active(key)}
                onClick={() => pick(key)}
                className="absolute top-0 h-full w-14 -translate-x-1/2 text-xs hover:bg-muted/40"
                style={{ left: x(i) + '%' }}
              >
                <span
                  className={
                    'absolute left-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background ' +
                    (active(key) ? 'bg-orange-500' : 'bg-teal-600')
                  }
                  style={{ top: y(n) + '%' }}
                />
                <span className="absolute left-0 top-full w-full truncate">
                  {key}
                  <br />
                  {show(n)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="max-h-48 overflow-auto">
      {points.map(({ key, n }) => (
        <button
          type="button"
          key={key}
          aria-pressed={active(key)}
          title={key + ' · ' + show(n)}
          onClick={() => pick(key)}
          className="flex w-full items-center gap-2 rounded px-1 py-1 text-xs hover:bg-muted"
        >
          <span className="w-1/3 truncate text-left">{key}</span>
          <span className="relative h-3 flex-1 rounded bg-muted">
            <span
              className={'absolute h-full rounded ' + (active(key) ? 'bg-orange-500' : 'bg-teal-600')}
              style={{ left: Math.min(pct(0), pct(n)) + '%', width: Math.abs(pct(n) - pct(0)) + '%' }}
            />
          </span>
          <span className="tabular-nums">{show(n)}</span>
        </button>
      ))}
    </div>
  );
}

export function Dashboard({
  columns,
  source,
  rows,
  slice,
  change,
  storageKey,
}: {
  columns: Column[];
  source: Item[];
  rows: Item[];
  slice: Slice;
  change: (s: Slice) => void;
  storageKey: string;
}) {
  const name = (f: string) => columns.find((c) => c.field === f)?.headerText || f;
  const fields = columns.map((c) => c.field);
  const numbers = columns
    .filter(
      (c) =>
        c.filterType === 'number' ||
        source.slice(0, 100).some((r) => typeof r.originalRow[c.field] === 'number'),
    )
    .map((c) => c.field);
  const dates = columns
    .filter(
      (c) =>
        c.filterType?.startsWith('date') ||
        source.slice(0, 100).some((r) => /^\d{4}-\d\d-\d\d/.test(day(r.originalRow[c.field]))),
    )
    .map((c) => c.field);
  const group = columns.find((c) => c.filterType === 'select')?.field || fields[0] || '';
  const base = { kind: 'KPI', op: 'Count', group, metric: numbers[0] || '', wide: false };
  const total = { ...base, op: numbers.length ? 'Sum' : 'Count' };
  const initial = [
    base,
    ...(numbers.length ? [total] : []),
    { ...base, kind: 'Bars', wide: !numbers.length },
  ];
  const key = storageKey + '_dashboard_v1';
  const [widgets, set] = React.useState<Widget[]>(() => {
    try {
      const saved: Widget[] = JSON.parse(localStorage.getItem(key) || 'null');
      if (
        Array.isArray(saved) &&
        saved.every(
          (w) =>
            w &&
            kinds.includes(w.kind) &&
            ops.includes(w.op) &&
            (w.op === 'Count' || fields.includes(w.metric)) &&
            (w.kind === 'KPI' || fields.includes(w.group)),
        )
      )
        return saved;
    } catch {}
    return initial;
  });
  const [draft, edit] = React.useState({ ...total, kind: 'Bars' });
  const [status, message] = React.useState('');
  const drag = React.useRef<number | null>(null);
  function update(list: Widget[]) {
    set(list);
    message('Unsaved changes');
  }
  function move(i: number, j: number) {
    const list = widgets.slice();
    list.splice(j, 0, ...list.splice(i, 1));
    update(list);
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(widgets));
      message('Saved');
    } catch {
      message('Storage unavailable');
    }
  }
  const options = (list: string[], names = false) =>
    list.map((v) => (
      <option key={v} value={v}>
        {names ? name(v) : v}
      </option>
    ));
  const prior = previous(slice);
  const before = prior ? source.filter((r) => matches(r.originalRow, prior)) : null;
  const categories = slice.field
    ? Array.from(new Set(source.map((r) => label(r.originalRow[slice.field!])))).sort()
    : [];
  return (
    <section
      aria-label="Dashboard builder"
      className="dashboard space-y-3 border-y bg-muted/30 p-4"
      onKeyDown={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
    >
      <style>
        {
          '@media print { body * {visibility:hidden} .dashboard,.dashboard * {visibility:visible} .dashboard {position:absolute;inset:0 auto auto 0;width:100%} .dashboard .tools {display:none} .dashboard article {break-inside:avoid} .dashboard div {overflow:visible;max-height:none} }'
        }
      </style>
      <div className="flex flex-wrap items-center gap-2">
        <strong>Overview</strong>
        <span className="mr-auto text-xs text-muted-foreground">
          {rows.length} of {source.length} rows
        </span>
        <div className="tools flex flex-wrap items-center gap-2 text-xs">
          <span role="status">{status}</span>
          <button type="button" className={control} onClick={() => update(initial)}>
            Reset layout
          </button>
          <button type="button" className={control} onClick={save}>
            Save layout
          </button>
          <button type="button" className={control} onClick={() => window.print()}>
            Print / PDF
          </button>
        </div>
      </div>
      <div className="tools flex flex-wrap items-center gap-2">
        <select
          className={control}
          aria-label="Slice by"
          value={slice.field || ''}
          onChange={(e) => change({ ...slice, field: e.target.value, value: '' })}
        >
          <option value="">Slice by…</option>
          {options(fields, true)}
        </select>
        {slice.field && (
          <select
            className={control}
            aria-label="Category"
            value={slice.value || ''}
            onChange={(e) => change({ ...slice, value: e.target.value })}
          >
            <option value="">All values</option>
            {options(categories)}
          </select>
        )}
        {!!dates.length && (
          <>
            <select
              aria-label="Date field"
              className={control}
              value={slice.date || dates[0]}
              onChange={(e) => change({ ...slice, date: e.target.value })}
            >
              {options(dates, true)}
            </select>
            {(['from', 'to'] as const).map((k) => (
              <label className="text-xs" key={k}>
                {k === 'from' ? 'From ' : 'To '}
                <input
                  type="date"
                  className={control}
                  value={slice[k] || ''}
                  onChange={(e) => change({ ...slice, date: slice.date || dates[0], [k]: e.target.value })}
                />
              </label>
            ))}
          </>
        )}
        <button type="button" className={control} onClick={() => change({})}>
          Clear filters
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {widgets.map((w, i) => {
          const kpi = w.kind === 'KPI';
          const value = kpi ? aggregate(rows, w) : null;
          const old = kpi && before ? aggregate(before, w) : null;
          const title =
            (w.op === 'Count' ? 'Row count' : w.op + ' · ' + name(w.metric)) +
            (kpi ? '' : ' by ' + name(w.group));
          return (
            <article
              key={i}
              className={'min-w-0 rounded-lg border bg-card p-3 shadow-sm ' + (w.wide ? 'md:col-span-2' : '')}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (drag.current !== null) move(drag.current, i);
                drag.current = null;
              }}
            >
              <div className="mb-3 flex items-center gap-1">
                <span
                  draggable
                  onDragStart={(e) => {
                    drag.current = i;
                    e.dataTransfer.setData('text/plain', String(i));
                  }}
                  onDragEnd={() => (drag.current = null)}
                  className="tools cursor-grab"
                >
                  <GripVertical size={15} />
                </span>
                <h3 className="mr-auto text-sm font-medium">{title}</h3>
                <div className="tools flex">
                  {[
                    { title: 'Move left', icon: ArrowLeft, run: () => move(i, i - 1), disabled: i === 0 },
                    {
                      title: 'Move right',
                      icon: ArrowRight,
                      run: () => move(i, i + 1),
                      disabled: i === widgets.length - 1,
                    },
                    {
                      title: 'Resize widget',
                      icon: ChevronsLeftRight,
                      run: () => update(widgets.map((v, j) => (i === j ? { ...v, wide: !v.wide } : v))),
                    },
                    {
                      title: 'Remove widget',
                      icon: Trash2,
                      run: () => update(widgets.filter((_, j) => i !== j)),
                    },
                  ].map((a) => (
                    <button
                      type="button"
                      title={a.title}
                      aria-label={a.title}
                      key={a.title}
                      disabled={a.disabled}
                      onClick={a.run}
                      className="rounded p-1 hover:bg-muted disabled:opacity-30"
                    >
                      <a.icon size={14} />
                    </button>
                  ))}
                </div>
              </div>
              {kpi ? (
                <>
                  <div className="text-3xl font-semibold tabular-nums">{show(value)}</div>
                  {prior && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {prior.from} – {prior.to} · {show(old)}
                      {old !== null && old !== 0 && value !== null
                        ? ' (' + show((100 * (value - old)) / Math.abs(old)) + '%)'
                        : ''}
                    </p>
                  )}
                </>
              ) : (
                <Chart
                  w={w}
                  rows={
                    slice.field === w.group
                      ? source.filter((r) => matches(r.originalRow, { ...slice, value: '' }))
                      : rows
                  }
                  slice={slice}
                  pick={(v) =>
                    change({
                      ...slice,
                      field: w.group,
                      value: slice.field === w.group && slice.value === v ? '' : v,
                    })
                  }
                />
              )}
            </article>
          );
        })}
      </div>
      <div className="tools flex flex-wrap items-center gap-2">
        <select
          className={control}
          aria-label="Widget type"
          value={draft.kind}
          onChange={(e) => edit({ ...draft, kind: e.target.value })}
        >
          {options(kinds)}
        </select>
        <select
          className={control}
          aria-label="Aggregation"
          value={draft.op}
          onChange={(e) => edit({ ...draft, op: e.target.value })}
        >
          {options(numbers.length ? ops : ['Count'])}
        </select>
        {draft.op !== 'Count' && (
          <select
            className={control}
            aria-label="Measure"
            value={draft.metric}
            onChange={(e) => edit({ ...draft, metric: e.target.value })}
          >
            {options(numbers, true)}
          </select>
        )}
        {draft.kind !== 'KPI' && (
          <select
            className={control}
            aria-label="Group by"
            value={draft.group}
            onChange={(e) => edit({ ...draft, group: e.target.value })}
          >
            {options(fields, true)}
          </select>
        )}
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground"
          onClick={() => update([...widgets, draft])}
        >
          + Add widget
        </button>
      </div>
    </section>
  );
}
