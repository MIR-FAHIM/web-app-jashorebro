import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, FolderTree, Package, Plus, RefreshCw, Search } from 'lucide-react'
import { Card } from '@/shared/ui/Card'
import { Button } from '@/shared/ui/Button'
import { formatCurrency } from '@/shared/lib/formatCurrency'
import { resolveImageUrl } from '@/shared/lib/mediaUrl'
import { resellerBrainApi } from '../../api/resellerBrainApi'
import { ResellerBrainImportModal } from './ResellerBrainImportModal'

const fieldClass = 'bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:border-brand focus:outline-none'

/**
 * Admin → Catalog → "ResellerBrain catalog": every live ResellerBrain product,
 * ready to add to AddaBuy at AddaBuy's own price.
 */
export function ResellerBrainCatalogTab({ onProductsChanged }) {
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [inStockOnly, setInStockOnly] = useState(true)
  const [page, setPage] = useState(1)
  const [reloadCount, setReloadCount] = useState(0)
  const [selected, setSelected] = useState({})
  const [modalProducts, setModalProducts] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [syncingCategories, setSyncingCategories] = useState(false)
  const [notice, setNotice] = useState('')

  // The last answer from ResellerBrain, tagged with the request it belongs to;
  // "loading" simply means the answer on screen is for an older request.
  const requestKey = JSON.stringify([query, categoryId, inStockOnly, page, reloadCount])
  const [answer, setAnswer] = useState({ key: null, products: [], meta: null, error: '' })
  const isLoading = answer.key !== requestKey
  const products = answer.products
  const meta = answer.meta || { current_page: 1, last_page: 1, total: 0, default_markup_percent: 30 }
  const error = isLoading ? '' : answer.error

  // Wait for typing to stop before searching ResellerBrain.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery((prev) => {
        if (prev !== search.trim()) setPage(1)
        return search.trim()
      })
    }, 400)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    let alive = true
    resellerBrainApi.getCatalog({ q: query, category_id: categoryId, in_stock_only: inStockOnly, page })
      .then((res) => {
        if (alive) setAnswer({ key: requestKey, products: res.data || [], meta: res.meta || null, error: '' })
      })
      .catch((err) => {
        if (alive) setAnswer({ key: requestKey, products: [], meta: null, error: err.message || 'Could not reach ResellerBrain.' })
      })
    return () => { alive = false }
  }, [requestKey, query, categoryId, inStockOnly, page])

  const load = useCallback(() => setReloadCount((n) => n + 1), [])

  useEffect(() => {
    let alive = true
    resellerBrainApi.getCategories().then((list) => { if (alive) setCategories(list) }).catch(() => {})
    return () => { alive = false }
  }, [])

  const selectedList = Object.values(selected)
  const toggle = (p) => setSelected((s) => {
    const next = { ...s }
    if (next[p.id]) delete next[p.id]
    else next[p.id] = p
    return next
  })

  const syncNow = async () => {
    setSyncing(true)
    setNotice('')
    try {
      const res = await resellerBrainApi.syncNow()
      setNotice(res.message || 'Synced.')
      onProductsChanged?.()
    } catch (err) {
      setNotice(err.message || 'Sync failed.')
    } finally {
      setSyncing(false)
    }
  }

  const syncCategories = async () => {
    // The categories are always copied; this only decides what happens to products already added.
    const overwrite = window.confirm(
      'The ResellerBrain categories will be copied into AddaBuy.\n\n' +
      'Also move ALL products you already added from ResellerBrain into their ResellerBrain category?\n' +
      'This replaces the categories you chose for them.\n\n' +
      'OK = yes, move them all.   Cancel = no, only place products waiting in "Others".'
    )
    setSyncingCategories(true)
    setNotice('')
    try {
      const res = await resellerBrainApi.syncCategories({ overwrite })
      setNotice(res.message || 'Categories synced.')
      load()
      onProductsChanged?.()
    } catch (err) {
      setNotice(err.message || 'Category sync failed.')
    } finally {
      setSyncingCategories(false)
    }
  }

  const imported = () => {
    setSelected({})
    load()
    onProductsChanged?.()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 border-b border-slate-800 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search ResellerBrain products..."
              aria-label="Search ResellerBrain products"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${fieldClass} w-full pl-9`}
            />
          </div>
          <select aria-label="ResellerBrain category" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1) }} className={fieldClass}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={inStockOnly} onChange={(e) => { setInStockOnly(e.target.checked); setPage(1) }} className="accent-orange-500" />
            In stock only
          </label>
        </div>

        <div className="flex items-center gap-2">
          {selectedList.length > 0 && (
            <Button variant="drop-fire" size="sm" onClick={() => setModalProducts(selectedList)} className="gap-1.5 font-bold">
              <Plus size={15} /> Add {selectedList.length} selected
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={syncCategories} isLoading={syncingCategories} className="gap-1.5 border-slate-700 bg-slate-800 font-bold text-slate-200 hover:bg-slate-700">
            {!syncingCategories && <FolderTree size={14} />} Sync categories
          </Button>
          <Button variant="secondary" size="sm" onClick={syncNow} isLoading={syncing} className="gap-1.5 border-slate-700 bg-slate-800 font-bold text-slate-200 hover:bg-slate-700">
            {!syncing && <RefreshCw size={14} />} Sync stock &amp; prices
          </Button>
        </div>
      </div>

      {notice && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-slate-200">
          <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-400" />
          <p>{notice}</p>
        </div>
      )}

      {error ? (
        <Card className="flex items-start gap-3 border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">ResellerBrain catalog is not available</p>
            <p className="mt-1 text-red-300">{error}</p>
          </div>
        </Card>
      ) : isLoading && products.length === 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 border-slate-800 bg-slate-900 p-10 text-center text-xs text-slate-400">
          <Package size={28} className="text-slate-600" />
          <p>No ResellerBrain products match.</p>
        </Card>
      ) : (
        <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${isLoading ? 'opacity-60' : ''}`}>
          {products.map((p) => {
            const onAddaBuy = Boolean(p.addabuy_product_id)
            const isSelected = Boolean(selected[p.id])
            return (
              <Card
                key={p.id}
                className={`flex flex-col overflow-hidden border bg-slate-900 text-xs transition-colors ${isSelected ? 'border-orange-500/60' : 'border-slate-800'}`}
              >
                <div className="relative aspect-[4/3] bg-slate-800">
                  {p.primary_image_url ? (
                    <img src={resolveImageUrl(p.primary_image_url)} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <div className="grid size-full place-items-center text-slate-600"><Package size={28} /></div>
                  )}
                  {!onAddaBuy && p.available && (
                    <label className="absolute left-2 top-2 flex size-8 cursor-pointer items-center justify-center rounded-lg bg-slate-950/80">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggle(p)}
                        aria-label={`Select ${p.name}`}
                        className="size-4 accent-orange-500"
                      />
                    </label>
                  )}
                  {onAddaBuy && (
                    <span className="absolute left-2 top-2 rounded-lg bg-emerald-500/90 px-2 py-1 text-[10px] font-bold text-white">On AddaBuy</span>
                  )}
                  {!p.available && (
                    <span className="absolute right-2 top-2 rounded-lg bg-red-500/90 px-2 py-1 text-[10px] font-bold text-white">Out of stock</span>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div>
                    <p className="line-clamp-2 font-bold leading-snug text-white" title={p.name}>{p.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{p.category?.name || 'Uncategorised'} · #{p.id}</p>
                    {p.addabuy_category && (
                      <p className="mt-0.5 text-[11px] text-emerald-400" title="AddaBuy category this product goes into">
                        → AddaBuy: {p.addabuy_category.name}
                      </p>
                    )}
                  </div>

                  <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                    <dt className="text-slate-500">Wholesale</dt>
                    <dd className="text-right font-bold text-white">{formatCurrency(p.admin_price)}</dd>
                    <dt className="text-slate-500">Suggested</dt>
                    <dd className="text-right text-slate-300">{formatCurrency(p.default_addabuy_price)}</dd>
                    <dt className="text-slate-500">Max price</dt>
                    <dd className="text-right text-slate-300">{formatCurrency(p.max_resell_price)}</dd>
                    <dt className="text-slate-500">Stock</dt>
                    <dd className="text-right text-slate-300">{p.current_stock}{p.variants?.length > 0 ? ` · ${p.variants.length} variants` : ''}</dd>
                  </dl>

                  <div className="mt-auto pt-1">
                    {onAddaBuy ? (
                      <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-center font-bold text-emerald-400">Added (AddaBuy #{p.addabuy_product_id})</p>
                    ) : (
                      <Button
                        variant="drop-fire"
                        size="sm"
                        disabled={!p.available}
                        onClick={() => setModalProducts([p])}
                        className="w-full gap-1.5 font-bold"
                      >
                        <Plus size={15} /> Add to AddaBuy
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {meta.last_page > 1 && !error && (
        <nav className="flex items-center justify-between text-xs text-slate-400" aria-label="Catalog pages">
          <span>{meta.total} products · page {meta.current_page} of {meta.last_page}</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={page <= 1 || isLoading} onClick={() => setPage((n) => n - 1)} aria-label="Previous page">
              <ChevronLeft size={15} />
            </Button>
            <Button variant="ghost" size="sm" disabled={page >= meta.last_page || isLoading} onClick={() => setPage((n) => n + 1)} aria-label="Next page">
              <ChevronRight size={15} />
            </Button>
          </div>
        </nav>
      )}

      {modalProducts && (
        <ResellerBrainImportModal
          isOpen
          onClose={() => setModalProducts(null)}
          products={modalProducts}
          defaultMarkup={meta.default_markup_percent ?? 30}
          onImported={imported}
        />
      )}
    </div>
  )
}
