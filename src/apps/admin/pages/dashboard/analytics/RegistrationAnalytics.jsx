import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Card } from '@/shared/ui/Card'
import { adminApi } from '../../../api/adminApi'
import { BarChart, ErrorNote, SegmentedControl, Trend } from './BarChart'
import { CHART_COLORS, formatCount, useAsync } from './analyticsShared'

const nf = formatCount

const TILES = [
  { key: 'today', label: 'Today' },
  { key: 'last_3_days', label: 'Last 3 days' },
  { key: 'this_week', label: 'This week', hint: 'Since Saturday' },
  { key: 'this_month', label: 'This month' },
]

export function RegistrationAnalytics() {
  const [months, setMonths] = useState(12)
  const stats = useAsync(() => adminApi.getRegistrationStats(), 'stats')
  const growth = useAsync(() => adminApi.getRegistrationGrowth({ months }), `growth-${months}`)
  const counts = stats.data?.counts
  const timeline = growth.data?.timeline || []
  const rows = timeline.map((m) => ({
    key: m.month,
    label: m.label,
    shortLabel: months > 12 ? m.label.replace(/^(\w{3}) \d{2}(\d{2})$/, "$1 '$2") : m.label.slice(0, 3),
    values: { registrations: m.registrations },
    raw: m,
  }))
  const current = timeline.find((m) => m.is_current_month)

  return (
    <Card className="min-w-0 space-y-5 border-slate-800 bg-slate-900 p-5 shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <UserPlus size={18} className="text-orange-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">Registrations</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">New accounts, counted in Bangladesh time.</p>
        </div>
        {counts && (
          <div className="text-right">
            <p className="text-2xl font-black tracking-tight text-white">{nf(counts.total)}</p>
            <p className="text-[11px] text-slate-500">total registered · {nf(counts.active_accounts)} active</p>
          </div>
        )}
      </div>

      {stats.error ? <ErrorNote>Registration counts could not be loaded.</ErrorNote> : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {TILES.map((tile) => (
            <div key={tile.key} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">{tile.label}</p>
              <p className="mt-1.5 text-xl font-black text-white">{stats.loading ? <span className="inline-block h-6 w-10 animate-pulse rounded bg-slate-800" /> : nf(counts?.[tile.key])}</p>
              <p className="mt-1 text-[10px] text-slate-500">
                {tile.key === 'this_month' && stats.data
                  ? <Trend percent={stats.data.comparison.this_month_growth_percent} suffix="vs last month" />
                  : tile.hint || (stats.data?.ranges?.[tile.key] ? `From ${stats.data.ranges[tile.key].from}` : ' ')}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 border-t border-slate-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Monthly growth</h3>
            {growth.data && (
              <p className="text-[11px] text-slate-400">
                {nf(growth.data.summary.registrations_in_range)} in {growth.data.months} months · avg {nf(Math.round(growth.data.summary.average_per_month))}/month
                {growth.data.summary.best_month && <> · best {timeline.find((m) => m.month === growth.data.summary.best_month.month)?.label}</>}
              </p>
            )}
          </div>
          <SegmentedControl
            label="Months shown"
            value={months}
            onChange={setMonths}
            options={[{ value: 6, label: '6M' }, { value: 12, label: '12M' }, { value: 24, label: '24M' }]}
          />
        </div>
        {growth.error ? <ErrorNote>Growth timeline could not be loaded.</ErrorNote>
          : growth.loading && !rows.length ? <div className="h-[220px] animate-pulse rounded-xl bg-slate-800/40" />
            : (
              <BarChart
                title="Month"
                rows={rows}
                highlightKey={current?.month}
                series={[{ key: 'registrations', label: 'Registrations', color: CHART_COLORS.primary }]}
                formatValue={nf}
                tooltipExtra={(row) => (
                  <div className="mt-1 space-y-0.5 border-t border-slate-800 pt-1 text-slate-400">
                    <p>Total by month end: <span className="text-white">{nf(row.raw.cumulative_total)}</span></p>
                    <p><Trend percent={row.raw.growth_percent} suffix="vs prior month" /></p>
                    {row.raw.is_current_month && <p className="text-amber-300">Month in progress</p>}
                  </div>
                )}
              />
            )}
      </div>
    </Card>
  )
}
