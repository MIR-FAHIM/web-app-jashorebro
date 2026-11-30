import { useState } from 'react'
import { ShoppingCart } from 'lucide-react'
import { Card } from '@/shared/ui/Card'
import { formatCurrency } from '@/shared/lib/formatCurrency'
import { adminApi } from '../../../api/adminApi'
import { BarChart, ErrorNote, Legend, SegmentedControl, Trend } from './BarChart'
import { CHART_COLORS, formatCount, useAsync } from './analyticsShared'

const nf = formatCount
const ORDER_SERIES = [
  { key: 'valid', label: 'Orders', color: CHART_COLORS.primary },
  { key: 'cancelled', label: 'Cancelled', color: CHART_COLORS.secondary },
]
const REVENUE_SERIES = [{ key: 'revenue', label: 'Revenue', color: CHART_COLORS.primary }]

const shortDate = (iso) => {
  const [, m, d] = iso.split('-')
  return `${Number(d)}/${Number(m)}`
}
const longDate = (iso, weekday) => `${weekday}, ${new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`

export function OrderAnalytics() {
  const [days, setDays] = useState(30)
  const [channel, setChannel] = useState('all')
  const { data, error, loading } = useAsync(() => adminApi.getOrderDailyStats({ days, channel }), `orders-${days}-${channel}`)
  const summary = data?.summary
  const rows = (data?.daily || []).map((d) => ({
    key: d.date,
    label: longDate(d.date, d.weekday),
    shortLabel: shortDate(d.date),
    values: { valid: d.valid_orders, cancelled: d.cancelled_orders, revenue: d.revenue },
    raw: d,
  }))
  const today = data?.daily?.[data.daily.length - 1]?.date

  const tiles = summary ? [
    { label: 'Orders', value: nf(summary.total_orders), trend: summary.previous_period.orders_growth_percent },
    { label: 'Revenue', value: formatCurrency(summary.revenue), trend: summary.previous_period.revenue_growth_percent, note: 'Excludes cancelled' },
    { label: 'Avg. order value', value: formatCurrency(Math.round(summary.average_order_value)), note: `${nf(summary.average_orders_per_day)} orders/day` },
    { label: 'Cancellation rate', value: `${summary.cancellation_rate_percent}%`, note: `${nf(summary.cancelled_orders)} cancelled · ${nf(summary.delivered_orders)} delivered` },
  ] : []

  return (
    <Card className="min-w-0 space-y-5 border-slate-800 bg-slate-900 p-5 shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShoppingCart size={18} className="text-orange-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">Orders by day</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {data ? `${data.from} → ${data.to}` : 'Daily order count and revenue'}
            {summary?.busiest_day && <> · busiest {shortDate(summary.busiest_day.date)} ({nf(summary.busiest_day.orders)})</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl label="Date range" value={days} onChange={setDays} options={[{ value: 7, label: '7D' }, { value: 30, label: '30D' }, { value: 90, label: '90D' }]} />
          <SegmentedControl label="Channel" value={channel} onChange={setChannel} options={[{ value: 'all', label: 'All' }, { value: 'web', label: 'Web' }, { value: 'pos', label: 'POS' }]} />
        </div>
      </div>

      {error ? <ErrorNote>Order analytics could not be loaded.</ErrorNote> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(tiles.length ? tiles : Array.from({ length: 4 }, (_, i) => ({ label: ' ', key: i }))).map((tile) => (
              <div key={tile.label + (tile.key ?? '')} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                <p className="text-[11px] font-medium text-slate-400">{tile.label}</p>
                <p className="mt-1.5 text-xl font-black text-white">{loading && !summary ? <span className="inline-block h-6 w-14 animate-pulse rounded bg-slate-800" /> : tile.value}</p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {tile.trend !== undefined ? <Trend percent={tile.trend} suffix={`vs previous ${days}d`} /> : tile.note || ' '}
                </p>
              </div>
            ))}
          </div>

          {loading && !rows.length ? <div className="h-[220px] animate-pulse rounded-xl bg-slate-800/40" /> : (
            <div className={`grid gap-6 xl:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">Order count</h3>
                  <Legend series={ORDER_SERIES} />
                </div>
                <BarChart
                  title="Day"
                  rows={rows}
                  series={ORDER_SERIES}
                  highlightKey={today}
                  formatValue={nf}
                  tooltipExtra={(row) => (
                    <p className="mt-1 border-t border-slate-800 pt-1 text-slate-400">Total: <span className="text-white">{nf(row.raw.orders)}</span> · Delivered: <span className="text-white">{nf(row.raw.delivered_orders)}</span></p>
                  )}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <h3 className="text-sm font-bold text-white">Revenue <span className="text-[11px] font-normal text-slate-500">(excludes cancelled)</span></h3>
                <BarChart
                  title="Day"
                  rows={rows}
                  series={REVENUE_SERIES}
                  highlightKey={today}
                  formatValue={(v) => formatCurrency(Math.round(v))}
                  tooltipExtra={(row) => (
                    <p className="mt-1 border-t border-slate-800 pt-1 text-slate-400">Avg. order: <span className="text-white">{formatCurrency(Math.round(row.raw.average_order_value))}</span></p>
                  )}
                />
              </div>
            </div>
          )}

          {data?.breakdown && (
            <div className="grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              {[['By status', data.breakdown.by_status], ['Payment method', data.breakdown.by_payment_method], ['Payment status', data.breakdown.by_payment_status], ['Channel', data.breakdown.by_channel]].map(([label, map]) => (
                <div key={label} className="min-w-0">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                  {Object.keys(map || {}).length === 0 ? <p className="text-xs text-slate-500">No orders</p> : (
                    <ul className="space-y-1">
                      {Object.entries(map).map(([k, v]) => (
                        <li key={k} className="flex justify-between gap-2 text-xs"><span className="truncate capitalize text-slate-300">{k.replace(/_/g, ' ')}</span><span className="font-semibold text-white">{nf(v)}</span></li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  )
}
