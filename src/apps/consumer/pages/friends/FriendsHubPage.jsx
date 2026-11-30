import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Loader2, RefreshCw, Search, Users, X } from 'lucide-react'
import { Card } from '@/shared/ui/Card'
import { Button } from '@/shared/ui/Button'
import { UserCard } from '@/features/friends/components/UserCard'
import { useFriends } from '@/features/friends/model/friendsContext'
import { friendsApi } from '@/features/friends/api/friendsApi'
import { useAuth } from '@/features/auth/model/authContext'
import { useLocale } from '@/shared/i18n/LocaleProvider'

function LoadError({ message, retry, loading = false, retained = false }) {
  const { t } = useLocale()
  return <Card role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0 flex-1"><p className="text-sm text-danger">{t(message)}</p>{retained && <p className="mt-1 text-xs text-muted">{t('friends9.previouslyLoaded')}</p>}</div><Button variant="outline" isLoading={loading} onClick={retry}>{t('friends9.retry')}</Button></Card>
}

function Loading({ label = 'friends9.loading' }) {
  const { t } = useLocale()
  return <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-muted"><Loader2 aria-hidden="true" size={19} className="animate-spin" />{t(label)}</p>
}

function usePeopleList({ accountId, query, enabled, revision }) {
  const searching = query.length >= 2
  const key = JSON.stringify([accountId, searching ? query : ''])
  const [result, setResult] = useState({ key: null, items: [], meta: null, loading: false, moreLoading: false, error: false, moreError: false })
  const [attempt, setAttempt] = useState(0)
  const requests = useRef(0)
  const latest = useRef(result)
  latest.current = result
  const readPage = (page) => searching ? friendsApi.findUsersPage(query, { page, per_page: 12 }) : friendsApi.getSuggestionsPage({ page, per_page: 12 })

  useEffect(() => {
    if (!enabled) return
    const requestId = ++requests.current
    const pages = latest.current.key === key ? Math.max(1, Number(latest.current.meta?.current_page || 1)) : 1
    setResult((previous) => ({ ...(previous.key === key ? previous : { key, items: [], meta: null }), loading: true, moreLoading: false, error: false, moreError: false }))
    Promise.all(Array.from({ length: pages }, (_, index) => readPage(index + 1))).then((responses) => {
      if (requests.current !== requestId) return
      const items = new Map()
      const lastPage = Math.max(1, Number(responses[0]?.meta?.last_page || 1))
      responses.slice(0, lastPage).forEach((response) => (response.data || []).forEach((person) => items.set(person.id, person)))
      const meta = responses[0]?.meta ? { ...responses[0].meta, current_page: Math.min(pages, lastPage) } : null
      setResult({ key, items: [...items.values()], meta, loading: false, moreLoading: false, error: false, moreError: false })
    }).catch(() => { if (requests.current === requestId) setResult((previous) => ({ ...previous, loading: false, error: true })) })
    return () => { requests.current += 1 }
  }, [enabled, key, query, searching, revision, attempt])

  const loadMore = async () => {
    const current = latest.current
    if (current.key !== key || current.loading || current.moreLoading || !current.meta || Number(current.meta.current_page) >= Number(current.meta.last_page)) return
    const requestId = ++requests.current
    setResult((previous) => ({ ...previous, moreLoading: true, moreError: false }))
    try {
      const response = await readPage(Number(current.meta.current_page) + 1)
      if (requests.current !== requestId) return
      setResult((previous) => {
        const items = new Map(previous.items.map((person) => [person.id, person]))
        ;(response.data || []).forEach((person) => items.set(person.id, person))
        return { ...previous, items: [...items.values()], meta: response.meta, moreLoading: false, moreError: false }
      })
    } catch { if (requests.current === requestId) setResult((previous) => ({ ...previous, moreLoading: false, moreError: true })) }
  }
  return { ...(result.key === key ? result : { items: [], meta: null, loading: true, error: false, moreLoading: false, moreError: false }), retry: () => setAttempt((value) => value + 1), loadMore, searching }
}

function FriendsContent({ accountId }) {
  const { t, formatNumber } = useLocale()
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const requestedTab = params.get('tab')
  const tab = ['my-friends', 'requests', 'discover'].includes(requestedTab) ? requestedTab : 'my-friends'
  const query = (params.get('q') || '').trim()
  const friendsQuery = (params.get('fq') || '').trim()
  const [findDraft, setFindDraft] = useState(query)
  const [friendDraft, setFriendDraft] = useState(friendsQuery)
  const [shortQuery, setShortQuery] = useState(false)
  const [notice, setNotice] = useState(null)
  const mounted = useRef(true)
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const data = useFriends()
  const people = usePeopleList({ accountId, query, enabled: tab === 'discover', revision: data.relationshipRevision })
  const currentFriends = data.friendsQuery === friendsQuery
  const friendsLoading = !currentFriends || data.isLoadingFriends || (!data.hasLoadedFriends && !data.friendsError)
  const friends = currentFriends ? data.friends : []
  const friendsMeta = currentFriends ? data.friendsMeta : null
  const requestsLoading = data.isLoadingRequests || (!data.hasLoadedRequests && !data.requestsError)
  const incoming = data.incomingRequests
  const outgoing = data.outgoingRequests

  useEffect(() => setFindDraft(query), [query])
  useEffect(() => setFriendDraft(friendsQuery), [friendsQuery])
  useEffect(() => {
    if (tab === 'my-friends' && data.friendsQuery !== friendsQuery) data.refreshFriends(friendsQuery)
  }, [tab, friendsQuery, data.friendsQuery, data.refreshFriends])

  const updateParams = (changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => { if (value == null || value === '') next.delete(key); else next.set(key, value) })
    navigate({ pathname: location.pathname, search: next.toString(), hash: location.hash }, { preventScrollReset: true })
  }
  const onActionComplete = ({ action, user, accountId: actionAccount }) => {
    if (!mounted.current || String(actionAccount) !== String(accountId)) return
    const keys = { send: 'friends9.sentNotice', accept: 'friends9.acceptedNotice', decline: 'friends9.declinedNotice', cancel: 'friends9.cancelledNotice', remove: 'friends9.removedNotice' }
    setNotice({ key: keys[action] || 'friends9.updatedNotice', name: user?.name || user?.username || t('friends9.person') })
  }
  const moreButton = (meta, loading, error, loadMore) => meta && Number(meta.current_page) < Number(meta.last_page) && <div className="space-y-2 text-center">{error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}<Button variant="outline" isLoading={loading} onClick={loadMore}>{t(error ? 'friends9.retryMore' : 'friends9.loadMore')}</Button></div>
  const requestRows = (requests, status) => requests.map((request) => <UserCard key={request.id} user={{ ...request.user, relationship_status: status, friendship_id: request.id }} onActionComplete={onActionComplete} />)

  return <>
    <nav aria-label={t('friends9.sections')} className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1">
      {[['my-friends', 'friends9.friends'], ['requests', 'friends9.requests'], ['discover', 'friends9.find']].map(([value, label]) => <button type="button" key={value} aria-current={tab === value ? 'page' : undefined} onClick={() => updateParams({ tab: value })} className={`flex min-h-11 min-w-0 flex-wrap items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold sm:text-sm ${tab === value ? 'bg-brand text-on-brand' : 'text-soft hover:bg-elevated'}`}><span>{t(label)}</span>{value === 'requests' && data.incomingCount > 0 && <span className="rounded-full bg-canvas/20 px-1.5 text-[10px]" aria-label={t('friends9.incomingCount', { count: data.incomingCount })}>{data.incomingCount > 99 ? `${formatNumber(99)}+` : formatNumber(data.incomingCount)}</span>}</button>)}
    </nav>
    {notice && <p role="status" className="rounded-xl border border-brand/30 bg-brand/5 p-3 text-sm text-ink">{t(notice.key, { name: notice.name })}</p>}
    {tab !== 'requests' && data.incomingCount > 0 && <button type="button" onClick={() => updateParams({ tab: 'requests' })} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/5 p-3 text-left text-sm text-ink"><span>{t('friends9.pendingBanner', { count: data.incomingCount })}</span><ArrowRight size={16} aria-hidden="true" className="shrink-0 text-brand" /></button>}

    {tab === 'my-friends' && <section aria-labelledby="friends-list-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h2 id="friends-list-heading" className="text-lg font-semibold text-ink">{t('friends9.yourFriends')}</h2><button type="button" onClick={() => data.refreshFriends(friendsQuery)} disabled={friendsLoading} aria-label={t('friends9.refreshFriends')} className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted disabled:opacity-50"><RefreshCw size={16} aria-hidden="true" /></button></div>
      <form role="search" onSubmit={(event) => { event.preventDefault(); updateParams({ fq: friendDraft.trim() || null }) }} className="flex gap-2"><div className="relative min-w-0 flex-1"><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input type="search" aria-label={t('friends9.searchFriends')} placeholder={t('friends9.searchFriends')} value={friendDraft} onChange={(event) => setFriendDraft(event.target.value)} className="min-h-12 w-full rounded-xl border border-field-border bg-surface pl-10 pr-11 text-sm text-ink" />{(friendDraft || friendsQuery) && <button type="button" onClick={() => { setFriendDraft(''); updateParams({ fq: null }) }} aria-label={t('friends9.clearSearch')} className="absolute right-0 top-0 flex size-12 items-center justify-center text-muted"><X aria-hidden="true" size={17} /></button>}</div><Button type="submit">{t('friends9.search')}</Button></form>
      {friendsMeta && <p role="status" className="text-xs text-muted">{t('friends9.showing', { count: friends.length, total: Number(friendsMeta.total) })}</p>}
      {data.friendsError && <LoadError message={data.friendsError} retry={() => data.refreshFriends(friendsQuery)} loading={friendsLoading} retained={friends.length > 0} />}
      {friendsLoading && <Loading label="friends9.loadingFriends" />}
      {friends.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{friends.map((friend) => <UserCard key={friend.id} user={{ ...friend, relationship_status: 'friends' }} onActionComplete={onActionComplete} />)}</div>}
      {!friendsLoading && !data.friendsError && friends.length === 0 && <Card className="space-y-3 p-6 text-center"><Users aria-hidden="true" size={27} className="mx-auto text-muted" /><h3 className="font-semibold text-ink">{t(friendsQuery ? 'friends9.noFriendMatches' : 'friends9.emptyFriends')}</h3><p className="text-sm text-muted">{t(friendsQuery ? 'friends9.changeSearch' : 'friends9.emptyFriendsDescription')}</p><Button variant="outline" onClick={friendsQuery ? () => { setFriendDraft(''); updateParams({ fq: null }) } : () => updateParams({ tab: 'discover' })}>{t(friendsQuery ? 'friends9.clearSearch' : 'friends9.findPeople')}</Button></Card>}
      {!friendsLoading && moreButton(friendsMeta, data.isLoadingMoreFriends, data.moreFriendsError, data.loadMoreFriends)}
    </section>}

    {tab === 'requests' && <section aria-labelledby="requests-heading" className="space-y-5">
      <div className="flex items-center justify-between gap-3"><h2 id="requests-heading" className="text-lg font-semibold text-ink">{t('friends9.requests')}</h2><button type="button" onClick={data.refreshRequests} disabled={requestsLoading} aria-label={t('friends9.refreshRequests')} className="flex size-11 items-center justify-center rounded-xl border border-line text-muted disabled:opacity-50"><RefreshCw size={16} aria-hidden="true" /></button></div>
      {data.requestsError && <LoadError message={data.requestsError} retry={data.refreshRequests} loading={requestsLoading} retained={incoming.length + outgoing.length > 0} />}
      {requestsLoading && <Loading label="friends9.loadingRequests" />}
      {data.hasLoadedRequests && <>
        <div className="space-y-3"><div><h3 className="font-semibold text-ink">{t('friends9.incomingHeading', { count: data.incomingCount })}</h3><p className="mt-1 text-xs text-muted">{t('friends9.incomingHelp')}</p></div>{incoming.length ? <div className="grid gap-3 sm:grid-cols-2">{requestRows(incoming, 'pending_received')}</div> : !requestsLoading && !data.requestsError && <Card className="p-5 text-sm text-muted">{t('friends9.noIncoming')}</Card>}{moreButton(data.incomingMeta, requestsLoading || data.isLoadingMoreIncoming, data.moreIncomingError, data.loadMoreIncomingRequests)}</div>
        <details className="rounded-2xl border border-line bg-surface p-4"><summary className="min-h-11 cursor-pointer font-semibold text-ink">{t('friends9.outgoingHeading', { count: data.outgoingCount })}</summary><div className="space-y-3 pt-2"><p className="text-xs text-muted">{t('friends9.outgoingHelp')}</p>{outgoing.length ? <div className="grid gap-3 sm:grid-cols-2">{requestRows(outgoing, 'pending_sent')}</div> : !requestsLoading && !data.requestsError && <p className="py-3 text-sm text-muted">{t('friends9.noOutgoing')}</p>}{moreButton(data.outgoingMeta, requestsLoading || data.isLoadingMoreOutgoing, data.moreOutgoingError, data.loadMoreOutgoingRequests)}</div></details>
      </>}
    </section>}

    {tab === 'discover' && <section aria-labelledby="find-heading" className="space-y-4">
      <h2 id="find-heading" className="text-lg font-semibold text-ink">{t('friends9.findPeople')}</h2>
      <form role="search" onSubmit={(event) => { event.preventDefault(); const value = findDraft.trim(); setShortQuery(value.length === 1); if (value.length !== 1) updateParams({ q: value || null }) }} className="flex gap-2"><div className="relative min-w-0 flex-1"><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input type="search" aria-label={t('friends9.searchPeople')} placeholder={t('friends9.searchPlaceholder')} aria-describedby="friends-search-hint" value={findDraft} onChange={(event) => { setFindDraft(event.target.value); setShortQuery(false) }} className="min-h-12 w-full rounded-xl border border-field-border bg-surface pl-10 pr-11 text-sm text-ink" />{(findDraft || query) && <button type="button" onClick={() => { setFindDraft(''); setShortQuery(false); updateParams({ q: null }) }} aria-label={t('friends9.clearSearch')} className="absolute right-0 top-0 flex size-12 items-center justify-center text-muted"><X size={17} aria-hidden="true" /></button>}</div><Button type="submit">{t('friends9.search')}</Button></form>
      <p id="friends-search-hint" role={shortQuery ? 'alert' : undefined} className={`text-xs ${shortQuery ? 'text-danger' : 'text-muted'}`}>{t('friends9.searchHint')}</p>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-ink">{t(people.searching ? 'friends9.searchResults' : 'friends9.suggestions')}</h3>{people.meta && <p role="status" className="text-xs text-muted">{t('friends9.showing', { count: people.items.length, total: Number(people.meta.total) })}</p>}</div>
      {!people.searching && <p className="text-xs text-muted">{t('friends9.suggestionsHelp')}</p>}
      {people.error && <LoadError message={people.searching ? 'friends9.searchError' : 'friends9.suggestionsError'} retry={people.retry} loading={people.loading} retained={people.items.length > 0} />}
      {people.loading && <Loading label={people.searching ? 'friends9.searching' : 'friends9.loadingSuggestions'} />}
      {people.items.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{people.items.map((person) => <UserCard key={person.id} user={person} onActionComplete={onActionComplete} />)}</div>}
      {!people.loading && !people.error && people.items.length === 0 && <Card className="space-y-3 p-6 text-center"><h3 className="font-semibold text-ink">{t(people.searching ? 'friends9.noPeopleMatches' : 'friends9.noSuggestions')}</h3><p className="text-sm text-muted">{t(people.searching ? 'friends9.changeSearch' : 'friends9.noSuggestionsHelp')}</p>{people.searching && <Button variant="outline" onClick={() => { setFindDraft(''); updateParams({ q: null }) }}>{t('friends9.clearSearch')}</Button>}</Card>}
      {!people.loading && moreButton(people.meta, people.moreLoading, people.moreError ? 'friends9.morePeopleError' : '', people.loadMore)}
    </section>}
  </>
}

export default function FriendsHubPage() {
  const { user, isAuthenticated, isLoading } = useAuth()
  const { t } = useLocale()
  const location = useLocation()
  return <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold text-ink">{t('friends9.heading')}</h1><p className="mt-1 text-sm text-muted">{t('friends9.description')}</p></div><Link to="/friend-picks" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand">{t('friends9.friendPicks')}<ArrowRight size={15} aria-hidden="true" /></Link></div>{isLoading ? <Loading label="friends9.loadingAccount" /> : isAuthenticated ? <FriendsContent key={user.id} accountId={user.id} /> : <Card className="mx-auto max-w-lg space-y-4 p-6 text-center"><Users size={29} aria-hidden="true" className="mx-auto text-brand" /><h2 className="text-lg font-semibold text-ink">{t('friends9.guestHeading')}</h2><p className="text-sm leading-relaxed text-muted">{t('friends9.guestDescription')}</p><Link to="/auth" state={{ from: location }} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand">{t('friends9.signIn')}</Link></Card>}</div>
}
