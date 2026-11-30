import { apiClient } from '@/shared/api/apiClient'

/**
 * Friends & Social Connections API Client (Activity-based endpoints)
 */
export const friendsApi = {
  /**
   * Get confirmed friends of the authenticated user with optional search query.
   */
  async getFriends({ query = '', page = 1, per_page = 12 } = {}) {
    const params = new URLSearchParams()
    if (query) params.append('q', query)
    if (page > 1) params.append('page', page.toString())
    params.append('per_page', String(per_page))

    const qs = params.toString() ? `?${params.toString()}` : ''
    const res = await apiClient(`/friends/get-friends${qs}`)
    return res
  },

  /**
   * Get pending incoming and outgoing friend requests + counts.
   */
  async getRequests({ incoming_page = 1, outgoing_page = 1, per_page = 12 } = {}) {
    const params = new URLSearchParams({ incoming_page: String(incoming_page), outgoing_page: String(outgoing_page), per_page: String(per_page) })
    const res = await apiClient(`/friends/get-friend-requests?${params}`)
    return res.data
  },

  /**
   * Send a friend request by recipient_id or username.
   */
  async sendRequest({ recipient_id, username }) {
    const res = await apiClient('/friends/send-friend-request', {
      method: 'POST',
      data: { recipient_id, username },
    })
    return res
  },

  /**
   * Accept an incoming friend request by friendship ID.
   */
  async acceptRequest(friendshipId) {
    const res = await apiClient(`/friends/accept-friend-request/${friendshipId}`, {
      method: 'POST',
    })
    return res
  },

  /**
   * Decline an incoming friend request.
   */
  async declineRequest(friendshipId) {
    const res = await apiClient(`/friends/decline-friend-request/${friendshipId}`, {
      method: 'POST',
    })
    return res
  },

  /**
   * Cancel an outgoing pending friend request.
   */
  async cancelRequest(friendshipId) {
    const res = await apiClient(`/friends/cancel-friend-request/${friendshipId}`, {
      method: 'DELETE',
    })
    return res
  },

  /**
   * Remove a confirmed friend.
   */
  async unfriend(userId) {
    const res = await apiClient(`/friends/unfriend-user/${userId}`, {
      method: 'DELETE',
    })
    return res
  },

  /**
   * Search users by name, username, or phone number.
   */
  async findUsers(query) {
    const res = await friendsApi.findUsersPage(query)
    return res.data || []
  },

  async findUsersPage(query, { page = 1, per_page = 12 } = {}) {
    if (!query || query.trim().length < 2) return { data: [], meta: { current_page: 1, last_page: 1, total: 0, per_page } }
    const params = new URLSearchParams({ q: query.trim(), page: String(page), per_page: String(per_page) })
    return apiClient(`/friends/find-friends?${params}`)
  },

  /**
   * Get suggested friends based on locality and mutual connections.
   */
  async getSuggestions() {
    const res = await friendsApi.getSuggestionsPage()
    return res.data || []
  },

  async getSuggestionsPage({ page = 1, per_page = 12 } = {}) {
    const params = new URLSearchParams({ page: String(page), per_page: String(per_page) })
    return apiClient(`/friends/get-friend-suggestions?${params}`)
  },

  /**
   * Get public identity, relationship status, and a page of public Picks.
   */
  async getUserProfile(username, { picks_page = 1, picks_per_page = 12 } = {}) {
    const params = new URLSearchParams({ picks_page: String(picks_page), picks_per_page: String(picks_per_page) })
    const res = await apiClient(`/users/get-user-profile/${encodeURIComponent(username)}?${params}`)
    return res.data
  },
}
