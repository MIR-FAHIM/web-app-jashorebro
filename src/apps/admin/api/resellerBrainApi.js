import { apiClient } from '@/shared/api/apiClient'

/**
 * Admin → Catalog → ResellerBrain catalog.
 * The AddaBuy backend talks to ResellerBrain with its partner keys; the browser never sees them.
 */
export const resellerBrainApi = {
  getCatalog({ q = '', category_id = '', in_stock_only = true, page = 1, per_page = 24 } = {}) {
    const params = new URLSearchParams()
    if (q) params.append('q', q)
    if (category_id) params.append('category_id', String(category_id))
    params.append('in_stock_only', in_stock_only ? '1' : '0')
    if (page > 1) params.append('page', String(page))
    params.append('per_page', String(per_page))
    return apiClient(`/admin/resellerbrain/catalog?${params.toString()}`)
  },

  async getCategories() {
    const res = await apiClient('/admin/resellerbrain/categories')
    return res.data || []
  },

  /** @param {{rb_product_ids:number[], price_mode:string, price_value:number, category_id?:number|null, status:string, title?:string}} body */
  importProducts(body) {
    return apiClient('/admin/resellerbrain/import', { method: 'POST', data: body })
  },

  updatePricing(productId, { price_mode, price_value }) {
    return apiClient(`/admin/resellerbrain/products/${productId}/pricing`, {
      method: 'PATCH',
      data: { price_mode, price_value },
    })
  },

  syncNow() {
    return apiClient('/admin/resellerbrain/sync', { method: 'POST' })
  },

  /** Copies the ResellerBrain category tree into AddaBuy and places added products in it. */
  syncCategories({ overwrite = false } = {}) {
    return apiClient('/admin/resellerbrain/categories/sync', { method: 'POST', data: { overwrite } })
  },

  sendOrder(orderId) {
    return apiClient(`/admin/resellerbrain/orders/${orderId}/send`, { method: 'POST' })
  },
}

/** Same rules as the backend (ResellerBrainCatalogService::priceFor / minPrice). */
export const RB_DELIVERY_CHARGE = 130

export function rbPriceFor(wholesale, mode, value) {
  const w = Number(wholesale) || 0
  const v = Number(value) || 0
  if (mode === 'fixed') return Math.round(v * 100) / 100
  if (mode === 'markup_amount') return Math.ceil(w + v)
  return Math.ceil(w * (1 + v / 100))
}

export function rbMinPrice(wholesale) {
  return Math.ceil(((Number(wholesale) || 0) + 0.01 * RB_DELIVERY_CHARGE) / 0.99)
}

/** AddaBuy profit for one unit: price − wholesale − 1% COD on (price + delivery). */
export function rbProfit(price, wholesale) {
  const p = Number(price) || 0
  return Math.round((p - (Number(wholesale) || 0) - 0.01 * (p + RB_DELIVERY_CHARGE)) * 100) / 100
}
