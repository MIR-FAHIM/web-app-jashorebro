import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { friendsApi } from '../api/friendsApi'
import { useAuth } from '@/features/auth/model/authContext'

const FriendsContext = createContext(null)
const PAGE_SIZE = 12
const emptyFriends = { accountKey: null, query: '', items: [], meta: null, totalCount: null, isLoading: false, isLoadingMore: false, hasLoaded: false, error: '', moreError: '' }
const emptyRequests = { accountKey: null, incoming: [], outgoing: [], incomingMeta: null, outgoingMeta: null, incomingCount: 0, outgoingCount: 0, isLoading: false, hasLoaded: false, error: '', isLoadingMoreIncoming: false, isLoadingMoreOutgoing: false, moreIncomingError: '', moreOutgoingError: '' }
const unique = (items) => [...new Map(items.map((item) => [String(item.id), item])).values()]
const pagesThrough = (page) => Array.from({ length: Math.max(1, Number(page) || 1) }, (_, index) => index + 1)
const pageMeta = (meta, items) => ({ current_page: 1, last_page: 1, total: items.length, per_page: PAGE_SIZE, ...meta })

export function FriendsProvider({ children }) {
  const { user, isAuthenticated, isLoading: isLoadingAuth } = useAuth()
  const accountKey = !isLoadingAuth && isAuthenticated ? String(user.id ?? user.username) : null
  const account = useRef({ key: accountKey, version: 0 })
  if (account.current.key !== accountKey) account.current = { key: accountKey, version: account.current.version + 1 }
  const [friendsState, setFriendsState] = useState(emptyFriends)
  const [requestsState, setRequestsState] = useState(emptyRequests)
  const [relationshipRevision, setRelationshipRevision] = useState(0)
  const [relationshipState, setRelationshipState] = useState({ accountKey: null, updates: {} })
  const mutationRevision = useRef(0)
  const friendsRef = useRef(friendsState)
  const requestsRef = useRef(requestsState)
  friendsRef.current = friendsState
  requestsRef.current = requestsState
  const friendQuery = useRef({ accountKey, query: '' })
  const friendsRequest = useRef(0)
  const requestsRequest = useRef(0)
  const incomingRequest = useRef(0)
  const outgoingRequest = useRef(0)
  const friendsMoreLock = useRef(false)
  const incomingMoreLock = useRef(false)
  const outgoingMoreLock = useRef(false)
  const mutationLock = useRef(null)
  const isCurrent = (owner, version) => account.current.key === owner && account.current.version === version

  const refreshFriends = useCallback(async (query) => {
    const version = account.current.version
    if (!accountKey || !isCurrent(accountKey, version)) return
    const current = friendsRef.current
    const nextQuery = typeof query === 'string' ? query.trim() : friendQuery.current.accountKey === accountKey ? friendQuery.current.query : ''
    friendQuery.current = { accountKey, query: nextQuery }
    const sameQuery = current.accountKey === accountKey && current.query === nextQuery
    const loadedPage = sameQuery ? current.meta?.current_page || 1 : 1
    const requestId = ++friendsRequest.current
    friendsMoreLock.current = false
    setFriendsState((previous) => ({ ...(sameQuery ? previous : emptyFriends), accountKey, query: nextQuery, isLoading: true, isLoadingMore: false, error: '', moreError: '' }))
    try {
      const pages = await Promise.all(pagesThrough(loadedPage).map((page) => friendsApi.getFriends({ query: nextQuery, page, per_page: PAGE_SIZE })))
      if (requestId !== friendsRequest.current || !isCurrent(accountKey, version)) return
      if (pages.some((response) => !Array.isArray(response.data))) throw new Error('Invalid friends response')
      const first = pages[0]
      const lastPage = Math.max(1, Number(first.meta?.last_page || 1))
      const validPages = pages.slice(0, lastPage)
      const items = unique(validPages.flatMap((response) => response.data))
      const meta = { ...pageMeta(first.meta, items), current_page: Math.min(Number(loadedPage), lastPage) }
      const totalCount = first.friends_count ?? first.total_count ?? (nextQuery ? sameQuery ? current.totalCount : null : meta.total)
      setFriendsState({ accountKey, query: nextQuery, items, meta, totalCount, isLoading: false, isLoadingMore: false, hasLoaded: true, error: '', moreError: '' })
    } catch {
      if (requestId === friendsRequest.current && isCurrent(accountKey, version)) setFriendsState((previous) => ({ ...previous, isLoading: false, error: 'friends9.friendsError' }))
    }
  }, [accountKey])

  const loadMoreFriends = useCallback(async () => {
    const current = friendsRef.current
    const version = account.current.version
    if (!accountKey || current.accountKey !== accountKey || current.isLoading || friendsMoreLock.current || !current.meta || Number(current.meta.current_page) >= Number(current.meta.last_page)) return
    friendsMoreLock.current = true
    const requestId = ++friendsRequest.current
    const page = Number(current.meta.current_page) + 1
    setFriendsState((previous) => ({ ...previous, isLoadingMore: true, moreError: '' }))
    try {
      const response = await friendsApi.getFriends({ query: current.query, page, per_page: PAGE_SIZE })
      if (requestId !== friendsRequest.current || !isCurrent(accountKey, version)) return
      if (!Array.isArray(response.data) || Number(response.meta?.current_page) !== page) throw new Error('Invalid friends page')
      setFriendsState((previous) => ({ ...previous, items: unique([...previous.items, ...response.data]), meta: pageMeta(response.meta, response.data), totalCount: response.friends_count ?? response.total_count ?? previous.totalCount, isLoadingMore: false, moreError: '' }))
    } catch {
      if (requestId === friendsRequest.current && isCurrent(accountKey, version)) setFriendsState((previous) => ({ ...previous, isLoadingMore: false, moreError: 'friends9.moreFriendsError' }))
    } finally { if (requestId === friendsRequest.current) friendsMoreLock.current = false }
  }, [accountKey])

  const refreshRequests = useCallback(async () => {
    const version = account.current.version
    if (!accountKey || !isCurrent(accountKey, version)) return
    const current = requestsRef.current
    const sameAccount = current.accountKey === accountKey
    const incomingPages = sameAccount ? current.incomingMeta?.current_page || 1 : 1
    const outgoingPages = sameAccount ? current.outgoingMeta?.current_page || 1 : 1
    const requestId = ++requestsRequest.current
    incomingRequest.current += 1
    outgoingRequest.current += 1
    incomingMoreLock.current = false
    outgoingMoreLock.current = false
    setRequestsState((previous) => ({ ...(sameAccount ? previous : emptyRequests), accountKey, isLoading: true, isLoadingMoreIncoming: false, isLoadingMoreOutgoing: false, error: '', moreIncomingError: '', moreOutgoingError: '' }))
    try {
      const pageRequests = [{ incoming_page: 1, outgoing_page: 1 }, ...pagesThrough(incomingPages).slice(1).map((page) => ({ incoming_page: page, outgoing_page: 1 })), ...pagesThrough(outgoingPages).slice(1).map((page) => ({ incoming_page: 1, outgoing_page: page }))]
      const responses = await Promise.all(pageRequests.map((options) => friendsApi.getRequests({ ...options, per_page: PAGE_SIZE })))
      if (requestId !== requestsRequest.current || !isCurrent(accountKey, version)) return
      if (responses.some((response) => !Array.isArray(response.incoming) || !Array.isArray(response.outgoing))) throw new Error('Invalid requests response')
      const first = responses[0]
      const incoming = unique(responses.slice(0, Number(incomingPages)).flatMap((response) => response.incoming))
      const outgoing = unique([first, ...responses.slice(Number(incomingPages))].flatMap((response) => response.outgoing))
      const incomingMeta = pageMeta(first.incoming_meta, incoming)
      const outgoingMeta = pageMeta(first.outgoing_meta, outgoing)
      incomingMeta.current_page = Math.min(Number(incomingPages), Number(incomingMeta.last_page))
      outgoingMeta.current_page = Math.min(Number(outgoingPages), Number(outgoingMeta.last_page))
      setRequestsState({ ...emptyRequests, accountKey, incoming, outgoing, incomingMeta, outgoingMeta, incomingCount: Number(first.incoming_count ?? incomingMeta.total), outgoingCount: Number(first.outgoing_count ?? outgoingMeta.total), hasLoaded: true })
    } catch {
      if (requestId === requestsRequest.current && isCurrent(accountKey, version)) setRequestsState((previous) => ({ ...previous, isLoading: false, error: 'friends9.requestsError' }))
    }
  }, [accountKey])

  const loadMoreRequests = useCallback(async (direction) => {
    const current = requestsRef.current
    const version = account.current.version
    const meta = direction === 'incoming' ? current.incomingMeta : current.outgoingMeta
    const lock = direction === 'incoming' ? incomingMoreLock : outgoingMoreLock
    const sequence = direction === 'incoming' ? incomingRequest : outgoingRequest
    const loadingField = direction === 'incoming' ? 'isLoadingMoreIncoming' : 'isLoadingMoreOutgoing'
    const errorField = direction === 'incoming' ? 'moreIncomingError' : 'moreOutgoingError'
    const metaField = direction === 'incoming' ? 'incomingMeta' : 'outgoingMeta'
    if (!accountKey || current.accountKey !== accountKey || current.isLoading || lock.current || !meta || Number(meta.current_page) >= Number(meta.last_page)) return
    lock.current = true
    const refreshId = requestsRequest.current
    const requestId = ++sequence.current
    const page = Number(meta.current_page) + 1
    setRequestsState((previous) => ({ ...previous, [loadingField]: true, [errorField]: '' }))
    try {
      const response = await friendsApi.getRequests({ [`${direction}_page`]: page, per_page: PAGE_SIZE })
      if (requestId !== sequence.current || refreshId !== requestsRequest.current || !isCurrent(accountKey, version)) return
      if (!Array.isArray(response[direction]) || Number(response[`${direction}_meta`]?.current_page) !== page) throw new Error('Invalid requests page')
      setRequestsState((previous) => ({ ...previous, [direction]: unique([...previous[direction], ...response[direction]]), [metaField]: response[`${direction}_meta`], incomingCount: Number(response.incoming_count ?? previous.incomingCount), outgoingCount: Number(response.outgoing_count ?? previous.outgoingCount), [loadingField]: false, [errorField]: '' }))
    } catch {
      if (requestId === sequence.current && refreshId === requestsRequest.current && isCurrent(accountKey, version)) setRequestsState((previous) => ({ ...previous, [loadingField]: false, [errorField]: direction === 'incoming' ? 'friends9.moreIncomingError' : 'friends9.moreOutgoingError' }))
    } finally { if (requestId === sequence.current) lock.current = false }
  }, [accountKey])

  useEffect(() => {
    if (friendQuery.current.accountKey !== accountKey) friendQuery.current = { accountKey, query: '' }
    mutationLock.current = null
    setRelationshipState({ accountKey, updates: {} })
    if (accountKey) { refreshRequests(); refreshFriends() }
    else { setFriendsState(emptyFriends); setRequestsState(emptyRequests) }
    return () => {
      account.current.version += 1
      friendsRequest.current += 1; requestsRequest.current += 1; incomingRequest.current += 1; outgoingRequest.current += 1
      friendsMoreLock.current = false; incomingMoreLock.current = false; outgoingMoreLock.current = false
    }
  }, [accountKey, refreshRequests, refreshFriends])

  const mutate = async (action, argument) => {
    const version = account.current.version
    const owner = accountKey
    if (!owner || !isCurrent(owner, version)) throw new Error('friends9.accountChanged')
    if (mutationLock.current) throw new Error('friends9.actionPending')
    const token = {}
    const direction = action === 'cancelRequest' ? 'outgoing' : 'incoming'
    const knownTarget = action === 'sendRequest' ? argument.recipient_id : action === 'unfriend' ? argument : requestsRef.current[direction].find((request) => String(request.id) === String(argument))?.user?.id
    mutationLock.current = token
    // A response that started before this mutation must never restore old rows.
    friendsRequest.current += 1; requestsRequest.current += 1; incomingRequest.current += 1; outgoingRequest.current += 1
    friendsMoreLock.current = false; incomingMoreLock.current = false; outgoingMoreLock.current = false
    setFriendsState((previous) => ({ ...previous, isLoading: false, isLoadingMore: false }))
    setRequestsState((previous) => ({ ...previous, isLoading: false, isLoadingMoreIncoming: false, isLoadingMoreOutgoing: false }))
    try {
      const response = await friendsApi[action](argument)
      if (!isCurrent(owner, version)) throw new Error('friends9.accountChanged')
      const targetId = response.target_user_id ?? knownTarget
      const revision = ++mutationRevision.current
      if (targetId != null) setRelationshipState((previous) => ({ accountKey: owner, updates: { ...(previous.accountKey === owner ? previous.updates : {}), [String(targetId)]: { relationship_status: response.relationship_status || (action === 'sendRequest' ? 'pending_sent' : action === 'acceptRequest' ? 'friends' : 'none'), friendship_id: response.friendship_id ?? null, revision } } }))
      if (action === 'acceptRequest' || action === 'declineRequest') setRequestsState((previous) => ({ ...previous, incoming: previous.incoming.filter((request) => String(request.id) !== String(argument)), incomingCount: Math.max(0, previous.incomingCount - 1) }))
      if (action === 'cancelRequest') setRequestsState((previous) => ({ ...previous, outgoing: previous.outgoing.filter((request) => String(request.id) !== String(argument)), outgoingCount: Math.max(0, previous.outgoingCount - 1) }))
      if (action === 'unfriend') setFriendsState((previous) => ({ ...previous, items: previous.items.filter((friend) => String(friend.id) !== String(argument)) }))
      if (action === 'sendRequest' && response.relationship_status === 'friends' && targetId != null) setRequestsState((previous) => {
        const removed = previous.incoming.filter((request) => String(request.user?.id) === String(targetId)).length
        return { ...previous, incoming: previous.incoming.filter((request) => String(request.user?.id) !== String(targetId)), incomingCount: Math.max(0, previous.incomingCount - removed) }
      })
      setRelationshipRevision(revision)
      await Promise.all([refreshRequests(), ...(action === 'acceptRequest' || action === 'unfriend' || response.relationship_status === 'friends' ? [refreshFriends()] : [])])
      if (!isCurrent(owner, version)) throw new Error('friends9.accountChanged')
      return response
    } catch (failure) {
      if (isCurrent(owner, version)) {
        // A network failure can still follow a server-side change. Restore authoritative
        // lists, including any initial reads invalidated when the action started.
        await Promise.all([refreshRequests(), refreshFriends()])
      }
      throw failure
    } finally { if (mutationLock.current === token) mutationLock.current = null }
  }

  const ownsFriends = accountKey !== null && friendsState.accountKey === accountKey
  const ownsRequests = accountKey !== null && requestsState.accountKey === accountKey
  const friends = ownsFriends ? friendsState : emptyFriends
  const requests = ownsRequests ? requestsState : emptyRequests
  return <FriendsContext.Provider value={{
    friends: friends.items, friendsQuery: friends.query, friendsMeta: friends.meta, friendsTotalCount: friends.totalCount,
    incomingRequests: requests.incoming, outgoingRequests: requests.outgoing, incomingCount: requests.incomingCount, outgoingCount: requests.outgoingCount,
    incomingMeta: requests.incomingMeta, outgoingMeta: requests.outgoingMeta,
    isLoadingFriends: friends.isLoading, isLoadingMoreFriends: friends.isLoadingMore,
    isLoadingRequests: requests.isLoading, isLoadingMoreIncoming: requests.isLoadingMoreIncoming, isLoadingMoreOutgoing: requests.isLoadingMoreOutgoing,
    hasLoadedFriends: friends.hasLoaded, hasLoadedRequests: requests.hasLoaded,
    friendsError: friends.error, moreFriendsError: friends.moreError, requestsError: requests.error, moreIncomingError: requests.moreIncomingError, moreOutgoingError: requests.moreOutgoingError,
    relationshipRevision, relationshipUpdates: relationshipState.accountKey === accountKey ? relationshipState.updates : {}, refreshRequests, refreshFriends, loadMoreFriends,
    loadMoreIncomingRequests: () => loadMoreRequests('incoming'), loadMoreOutgoingRequests: () => loadMoreRequests('outgoing'),
    sendRequest: (input) => mutate('sendRequest', input), acceptRequest: (id) => mutate('acceptRequest', id), declineRequest: (id) => mutate('declineRequest', id), cancelRequest: (id) => mutate('cancelRequest', id), unfriend: (id) => mutate('unfriend', id),
  }}>{children}</FriendsContext.Provider>
}

export function useFriends() {
  const context = useContext(FriendsContext)
  if (!context) throw new Error('useFriends must be used within a FriendsProvider')
  return context
}
