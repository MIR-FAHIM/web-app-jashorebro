import { useLayoutEffect, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'

const HEIGHT = 220
const PAD = { top: 12, right: 8, bottom: 26, left: 44 }
const SEGMENT_GAP = 2

// Smallest "nice" axis top (4 equal steps of 1/2/2.5/5 × 10ⁿ) that fits the value.
function niceMax(value) {
  if (value <= 0) return 4
  const rough = value / 4
  const exp = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].find((s) => s * exp >= rough) * exp
  return Math.max(step * 4, 4)
}

function topRoundedBar(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + w - radius}Q${x + w},${y} ${x + w},${y + radius}V${y + h}Z`
}

const compact = (n) => (n >= 1000 ? `${Math.round((n / 1000) * 10) / 10}k` : String(Math.round(n * 100) / 100))

/**
 * Responsive SVG bar chart (optionally stacked) with a hover tooltip and a data-table fallback.
 * rows: [{ key, label, shortLabel, values: { [seriesKey]: number } }]
 * series: [{ key, label, color }] — stacked bottom → top in this order.
 */
export function BarChart({ rows, series, title, formatValue = (v) => v.toLocaleString('en-US'), tooltipExtra, highlightKey }) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(640)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return undefined
    const update = () => setWidth(Math.max(260, el.clientWidth))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const totals = rows.map((row) => series.reduce((sum, s) => sum + (row.values[s.key] || 0), 0))
  const max = niceMax(Math.max(0, ...totals))
  const plotW = width - PAD.left - PAD.right
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const band = plotW / Math.max(rows.length, 1)
  const barW = Math.max(2, Math.min(28, band * 0.68))
  const y = (v) => PAD.top + plotH - (v / max) * plotH
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i)
  const labelEvery = Math.max(1, Math.ceil(rows.length / Math.floor(plotW / 52)))
  const hovered = hover === null ? null : rows[hover]

  return (
    <div className="min-w-0">
      <div ref={wrapRef} className="relative w-full" onMouseLeave={() => setHover(null)}>
        <svg width={width} height={HEIGHT} role="img" aria-label={title} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#1e293b" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[10px]">{compact(t)}</text>
            </g>
          ))}
          {rows.map((row, i) => {
            const cx = PAD.left + band * i + band / 2
            let base = 0
            const visible = series.filter((s) => (row.values[s.key] || 0) > 0)
            return (
              <g key={row.key} opacity={hover === null || hover === i ? 1 : 0.45}>
                {visible.map((s, idx) => {
                  const v = row.values[s.key]
                  const y0 = y(base)
                  const y1 = y(base + v)
                  base += v
                  const isTop = idx === visible.length - 1
                  const h = Math.max(1, y0 - y1 - (idx > 0 ? SEGMENT_GAP : 0))
                  const yTop = y0 - h - (idx > 0 ? SEGMENT_GAP : 0)
                  return isTop
                    ? <path key={s.key} d={topRoundedBar(cx - barW / 2, yTop, barW, h, 4)} fill={s.color} />
                    : <rect key={s.key} x={cx - barW / 2} y={yTop} width={barW} height={h} fill={s.color} />
                })}
                {(i % labelEvery === 0 || row.key === highlightKey) && (
                  <text x={cx} y={HEIGHT - 8} textAnchor="middle" className={row.key === highlightKey ? 'fill-slate-200 text-[10px] font-semibold' : 'fill-slate-500 text-[10px]'}>{row.shortLabel || row.label}</text>
                )}
                <rect x={PAD.left + band * i} y={PAD.top} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
              </g>
            )
          })}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} stroke="#334155" strokeWidth="1" />
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute z-10 min-w-[150px] rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl"
            style={{
              left: Math.min(Math.max(PAD.left + band * hover + band / 2 - 75, 0), width - 160),
              top: 0,
            }}
          >
            <p className="mb-1 font-semibold text-white">{hovered.label}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center justify-between gap-3 text-slate-300">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: s.color }} />{s.label}</span>
                <span className="font-semibold text-white">{formatValue(hovered.values[s.key] || 0)}</span>
              </p>
            ))}
            {tooltipExtra?.(hovered)}
          </div>
        )}
      </div>

      <details className="mt-2 text-xs text-slate-400">
        <summary className="cursor-pointer select-none py-1 hover:text-slate-200">Show data table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-slate-800">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-slate-950 text-slate-400">
              <tr><th scope="col" className="px-3 py-2">{title}</th>{series.map((s) => <th key={s.key} scope="col" className="px-3 py-2 text-right">{s.label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((row) => (
                <tr key={row.key}><td className="px-3 py-1.5 text-slate-300">{row.label}</td>{series.map((s) => <td key={s.key} className="px-3 py-1.5 text-right text-white">{formatValue(row.values[s.key] || 0)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export function Legend({ series }) {
  if (series.length < 2) return null
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>
      ))}
    </div>
  )
}

export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-8 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${value === o.value ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Trend({ percent, suffix = 'vs previous' }) {
  if (percent === null || percent === undefined) return <span className="text-slate-500">No earlier data</span>
  const up = percent > 0
  const flat = percent === 0
  return (
    <span className={flat ? 'text-slate-400' : up ? 'text-emerald-400' : 'text-rose-400'}>
      {flat ? '→' : up ? '▲' : '▼'} {Math.abs(percent).toLocaleString('en-US', { maximumFractionDigits: 1 })}% <span className="text-slate-500">{suffix}</span>
    </span>
  )
}

export function ErrorNote({ children }) {
  return <p role="alert" className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"><AlertTriangle size={14} aria-hidden="true" />{children}</p>
}
