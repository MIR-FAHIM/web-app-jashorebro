import { apiClient } from '@/shared/api/apiClient'

/**
 * Admin Panel & Control Center API Service (Activity-based endpoints)
 */
export const adminApi = {
  /**
   * Fetch executive KPIs and platform health.
   */
  async getOverview() {
    try {
      const res = await apiClient('/admin/overview/get-overview')
      return res.data
    } catch {
      // Graceful fallback if offline or backend route error
      return null
    }
  },

  /**
   * Registration counts: total, today, last 3 days, this week, this month (Asia/Dhaka).
   * Throws on failure so the dashboard can show an error instead of fake numbers.
   */
  async getRegistrationStats() {
    const res = await apiClient('/admin/analytics/get-registration-stats')
    return res.data
  },

  /**
   * Month-by-month registration timeline (1–60 months).
   */
  async getRegistrationGrowth({ months = 12 } = {}) {
    const res = await apiClient(`/admin/analytics/get-registration-growth?months=${encodeURIComponent(months)}`)
    return res.data
  },

  /**
   * Day-by-day order counts and revenue for the last N days, optionally one channel.
   */
  async getOrderDailyStats({ days = 30, channel = 'all' } = {}) {
    const params = new URLSearchParams({ days: String(days) })
    if (channel && channel !== 'all') params.append('channel', channel)
    const res = await apiClient(`/admin/analytics/get-order-daily-stats?${params.toString()}`)
    return res.data
  },

  /**
   * Fetch users directory.
   */
  async getUsers({ query = '', status = 'all', page = 1 } = {}) {
    try {
      const params = new URLSearchParams()
      if (query) params.append('q', query)
      if (status && status !== 'all') params.append('status', status)
      if (page > 1) params.append('page', page.toString())

      const qs = params.toString() ? `?${params.toString()}` : ''
      const res = await apiClient(`/admin/users/get-users${qs}`)
      return res
    } catch {
      return { data: [], meta: { total: 0 } }
    }
  },

  /**
   * Fetch producers / sellers.
   */
  async getSellers({ query = '', status = 'all', page = 1 } = {}) {
    try {
      const params = new URLSearchParams()
      if (query) params.append('q', query)
      if (status && status !== 'all') params.append('status', status)
      if (page > 1) params.append('page', page.toString())

      const qs = params.toString() ? `?${params.toString()}` : ''
      const res = await apiClient(`/admin/sellers/get-sellers${qs}`)
      return res
    } catch {
      return { data: [], meta: { total: 0 } }
    }
  },

  /**
   * Update seller status (e.g. approve, suspend).
   */
  async updateSellerStatus(id, status) {
    const res = await apiClient(`/admin/sellers/update-seller-status/${id}`, {
      method: 'PATCH',
      data: { status },
    })
    return res
  },

  /**
   * Update product moderation status or drop readiness.
   */
  async updateProduct(id, payload) {
    const res = await apiClient(`/admin/products/update-product-moderation/${id}`, {
      method: 'PATCH',
      data: payload,
    })
    return res
  },
}
