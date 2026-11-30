import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { Dialog } from '@/shared/ui/Dialog'
import { Button } from '@/shared/ui/Button'
import { formatCurrency } from '@/shared/lib/formatCurrency'
import { resolveImageUrl } from '@/shared/lib/mediaUrl'
import { adminCatalogApi } from '../../api/adminCatalogApi'
import { resellerBrainApi, rbMinPrice, rbPriceFor, rbProfit } from '../../api/resellerBrainApi'

const MODES = [
  { value: 'markup_percent', label: 'Markup %', hint: 'Follows wholesale: price = wholesale + %' },
  { value: 'markup_amount', label: 'Markup ৳', hint: 'Follows wholesale: price = wholesale + ৳' },
  { value: 'fixed', label: 'Fixed price', hint: 'Stays the same; hidden if wholesale rises above it' },
]

const fieldClass = 'w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-brand focus:outline-none'

/**
 * Adds one or more ResellerBrain products to AddaBuy at AddaBuy's own price.
 */
export function ResellerBrainImportModal({ isOpen, onClose, products, defaultMarkup = 30, onImported }) {
  // Mounted fresh for each "Add" click (the parent renders it only while open), so state starts clean.
  const single = products.length === 1 ? products[0] : null
  const [mode, setMode] = useState('markup_percent')
  const [value, setValue] = useState(String(defaultMarkup))
  const [categoryId, setCategoryId] = useState('')
  const [status, setStatus] = useState('draft')
  const [title, setTitle] = useState(single?.name || '')
  const [categories, setCategories] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    let alive = true
    adminCatalogApi.getCategoriesLookup()
      .then((list) => { if (alive) setCategories(list) })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  // Price check for every selected product with the chosen rule.
  const rows = useMemo(() => products.map((p) => {
    const wholesale = Number(p.admin_price) || 0
    const price = rbPriceFor(wholesale, mode, value)
    const min = rbMinPrice(wholesale)
    return {
      product: p,
      wholesale,
      price,
      min,
      profit: rbProfit(price, wholesale),
      tooLow: price < min,
      aboveMax: p.max_resell_price && price > Number(p.max_resell_price),
    }
  }), [products, mode, value])

  const blocked = rows.some((r) => r.tooLow) || value === '' || Number(value) < 0
  // "Same as ResellerBrain" (empty) works when every product has a ResellerBrain category.
  const withoutRbCategory = products.filter((p) => !p.category?.id)
  const needsCategory = status === 'published' && !categoryId && withoutRbCategory.length > 0
  const autoLabel = single
    ? (single.addabuy_category?.name || single.category?.name || null)
    : null

  const submit = async (event) => {
    event.preventDefault()
    if (blocked || needsCategory) return
    setSaving(true)
    setError('')
    try {
      const res = await resellerBrainApi.importProducts({
        rb_product_ids: products.map((p) => p.id),
        price_mode: mode,
        price_value: Number(value),
        category_id: categoryId ? Number(categoryId) : null,
        status,
        title: single ? title.trim() || undefined : undefined,
      })
      setResult(res)
      onImported?.()
    } catch (err) {
      setError(err.message || 'Could not add the product.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={single ? 'Add to AddaBuy' : `Add ${products.length} products to AddaBuy`}
      description="ResellerBrain delivers the order; AddaBuy keeps the difference between its price and wholesale."
      className="max-w-2xl"
    >
      {result ? (
        <div className="space-y-4 pt-2 text-xs">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-300">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <p>{result.message}</p>
          </div>
          {result.data?.failed?.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-300">
              {result.data.failed.map((f) => (
                <li key={f.rb_product_id}>#{f.rb_product_id}: {f.message}</li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <Button size="sm" onClick={onClose} className="font-bold">Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4 pt-2 text-xs">
          {single && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
              {single.primary_image_url && (
                <img src={resolveImageUrl(single.primary_image_url)} alt="" className="size-14 shrink-0 rounded-lg object-cover bg-slate-800" />
              )}
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{single.name}</p>
                <p className="mt-0.5 text-slate-400">
                  Wholesale {formatCurrency(single.admin_price)} · Stock {single.current_stock}
                  {single.variants?.length > 0 && ` · ${single.variants.length} variants`}
                </p>
              </div>
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-1 font-bold text-white">AddaBuy price</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {MODES.map((m) => (
                <label
                  key={m.value}
                  className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${mode === m.value ? 'border-orange-500/50 bg-orange-500/10' : 'border-slate-700 hover:bg-slate-800'}`}
                >
                  <input type="radio" name="price_mode" value={m.value} checked={mode === m.value} onChange={() => {
                    setMode(m.value)
                    if (m.value === 'fixed' && single) setValue(String(rbPriceFor(single.admin_price, 'markup_percent', defaultMarkup)))
                    else if (m.value === 'markup_percent') setValue(String(defaultMarkup))
                    else if (m.value === 'markup_amount') setValue('200')
                  }} className="sr-only" />
                  <span className="block font-bold text-white">{m.label}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-400">{m.hint}</span>
                </label>
              ))}
            </div>
            <label className="block">
              <span className="mb-1 block text-slate-400">
                {mode === 'fixed' ? 'Price (৳)' : mode === 'markup_amount' ? 'Add on top of wholesale (৳)' : 'Add on top of wholesale (%)'}
              </span>
              <input type="number" min="0" step="any" inputMode="decimal" required value={value} onChange={(e) => setValue(e.target.value)} className={fieldClass} />
            </label>
          </fieldset>

          <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-800">
            <table className="w-full text-left">
              <thead className="bg-slate-950/60 text-slate-400">
                <tr>
                  {!single && <th className="px-3 py-2">Product</th>}
                  <th className="px-3 py-2">Wholesale</th>
                  <th className="px-3 py-2">AddaBuy price</th>
                  <th className="px-3 py-2">Your profit / unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.product.id}>
                    {!single && <td className="max-w-[180px] truncate px-3 py-2 text-slate-200">{r.product.name}</td>}
                    <td className="px-3 py-2 text-slate-300">{formatCurrency(r.wholesale)}</td>
                    <td className={`px-3 py-2 font-bold ${r.tooLow ? 'text-red-400' : 'text-white'}`}>
                      {formatCurrency(r.price)}
                      {r.tooLow && <span className="block text-[10px] font-normal">At least {formatCurrency(r.min)}</span>}
                      {!r.tooLow && r.aboveMax && <span className="block text-[10px] font-normal text-amber-400">Above suggested max {formatCurrency(r.product.max_resell_price)}</span>}
                    </td>
                    <td className={`px-3 py-2 font-bold ${r.profit > 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatCurrency(r.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">Profit is after ResellerBrain&apos;s 1% COD charge. Delivery (৳130) is paid by the customer.</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-slate-400">AddaBuy category</span>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={fieldClass}>
                <option value="">
                  {autoLabel ? `Same as ResellerBrain: ${autoLabel}` : 'Same as ResellerBrain (auto)'}
                </option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {!categoryId && (
                <span className="mt-1 block text-[11px] text-slate-500">
                  {withoutRbCategory.length === 0
                    ? 'Uses the same category as on ResellerBrain.'
                    : `${withoutRbCategory.length} product(s) have no ResellerBrain category and go to "Others" as drafts.`}
                </span>
              )}
            </label>
            <fieldset>
              <legend className="mb-1 text-slate-400">Show on AddaBuy</legend>
              <div className="flex gap-2">
                {[['draft', 'Save as draft'], ['published', 'Publish now']].map(([v, label]) => (
                  <label key={v} className={`flex-1 cursor-pointer rounded-xl border px-3 py-2 text-center font-bold ${status === v ? 'border-orange-500/50 bg-orange-500/10 text-orange-300' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}>
                    <input type="radio" name="status" value={v} checked={status === v} onChange={() => setStatus(v)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          {needsCategory && <p className="text-[11px] text-amber-400">Some products have no ResellerBrain category. Choose a category to publish now.</p>}

          {single && (
            <label className="block">
              <span className="mb-1 block text-slate-400">Title on AddaBuy</span>
              <input type="text" maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
            </label>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-red-300">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="drop-fire" size="sm" isLoading={saving} disabled={blocked || needsCategory} className="font-bold">
              {single ? 'Add to AddaBuy' : `Add ${products.length} products`}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
