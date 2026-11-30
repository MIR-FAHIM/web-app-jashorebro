import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CircleHelp, Loader2, RefreshCw } from 'lucide-react'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { Card } from '@/shared/ui/Card'
import { Button } from '@/shared/ui/Button'
import { Dialog } from '@/shared/ui/Dialog'
import { communityApi } from '@/features/community/api/communityApi'
import { catalogApi } from '@/features/catalog/api/catalogApi'
import { useAuth } from '@/features/auth/model/authContext'
import { RecommendationFeedCard, DiscussionFeedCard, DropFeedCard, ShopFeedCard, CatalogFeedCard, FeedFeedbackModal } from '@/features/feed/components'
import { SaveToPicksModal } from '@/features/community/components/SaveToPicksModal'
import { UI_FEATURES } from '@/shared/config/features'

const contentTypes = ['recommendation', 'discussion', 'drop', 'catalog']
const flatten = (categories) => categories.flatMap((category) => [category, ...flatten(category.children || [])])
const idOf = (item) => item.feed_item_id || `${item.type}_${item.source_id ?? item.id}`
const emptyFeed = { key: null, items: [], page: 1, more: false, requiresAuth: false, partial: [] }

export default function HomePage() {
  const { t } = useLocale()
  const { user, isAuthenticated, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const rawTab = params.get('tab')
  const friendsOnly = rawTab === 'friends' || params.get('friends_only') === '1'
  const tab = friendsOnly ? 'friends' : ['following', 'trending'].includes(rawTab) ? rawTab : 'for_you'
  const category = params.get('cat') || params.get('category') || 'all'
  const type = contentTypes.includes(params.get('type')) ? params.get('type') : 'all'
  const query = params.get('q') || ''
  const key = JSON.stringify([user?.id || null, tab, category, type, query])
  const [feed, setFeed] = useState(emptyFeed)
  const [loading, setLoading] = useState(true)
  const [moreLoading, setMoreLoading] = useState(false)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [categories, setCategories] = useState([])
  const [categoryError, setCategoryError] = useState(false)
  const [categoryAttempt, setCategoryAttempt] = useState(0)
  const [guideOpen, setGuideOpen] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [saveProduct, setSaveProduct] = useState(null)
  const [notice, setNotice] = useState(null)
  const request = useRef(0)
  const feedRef = useRef(feed)
  feedRef.current = feed
  const currentKey = useRef(key)
  currentKey.current = key
  const lock = useRef(false)
  const session = useRef(`feed_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`)
  const impressions = useRef(new Set())
  const current = feed.key === key ? feed : emptyFeed
  const items = current.items
  const busy = authLoading || loading || feed.key !== key
  const hasFilters = tab !== 'for_you' || category !== 'all' || type !== 'all' || Boolean(query)
  useEffect(() => setNotice(null), [key])

  useEffect(() => {
    let active = true
    setCategoryError(false)
    catalogApi.getCategories().then((data) => { if (active) setCategories(flatten(Array.isArray(data) ? data : [])) }).catch(() => { if (active) setCategoryError(true) })
    return () => { active = false }
  }, [categoryAttempt])

  const readPage = (page) => communityApi.feed.getCommunityFeed({
    tab: tab === 'friends' ? 'for_you' : tab, friends_only: friendsOnly,
    category: category === 'all' ? undefined : category,
    content_type: type === 'all' ? undefined : type, include_shops: UI_FEATURES.personalStores,
    q: query || undefined, page, per_page: 12,
  })
  const record = (received, page) => {
    const fresh = received.filter((item) => !impressions.current.has(`${user?.id || 'guest'}:${idOf(item)}`))
    fresh.forEach((item) => impressions.current.add(`${user?.id || 'guest'}:${idOf(item)}`))
    if (!fresh.length) return
    communityApi.feed.addImpressions(fresh.map((item, index) => ({ feed_item_id: idOf(item), content_type: item.type, source_id: item.source_id || item.id, tab, position: (page - 1) * 12 + index, event_type: 'view' })), session.current).catch(() => {})
  }
  const supported = (received) => received.filter((item) => contentTypes.includes(item.type) || (UI_FEATURES.personalStores && item.type === 'shop'))

  useEffect(() => {
    if (authLoading) return
    const version = ++request.current
    const loadedPages = feedRef.current.key === key ? feedRef.current.page : 1
    setLoading(true); setMoreLoading(false); setError(null)
    lock.current = false
    setFeedback(null); setSaveProduct(null)
    Promise.all(Array.from({ length: loadedPages }, (_, index) => readPage(index + 1))).then((responses) => {
      if (version !== request.current || currentKey.current !== key) return
      if (responses.some((response) => !Array.isArray(response.data))) throw new Error('Invalid feed response')
      const first = responses[0]
      const received = new Map()
      responses.forEach((response) => supported(response.data).forEach((item) => received.set(idOf(item), item)))
      const last = responses.at(-1)
      const lastPage = Math.max(1, Math.ceil(Number(first.meta?.total || 0) / 12))
      setFeed({ key, items: [...received.values()], page: Math.min(loadedPages, lastPage), more: Boolean(last.meta?.has_more), requiresAuth: Boolean(first.requires_auth), partial: [...new Set(responses.flatMap((response) => response.meta?.partial_sources || []))] })
      setLoading(false)
      record([...received.values()], 1)
    }).catch(() => {
      if (version !== request.current || currentKey.current !== key) return
      setFeed((previous) => previous.key === key ? previous : { ...emptyFeed, key })
      setError('refresh'); setLoading(false)
    })
    return () => { request.current += 1 }
  }, [authLoading, key, attempt])

  const loadMore = async () => {
    if (lock.current || busy || !current.more) return
    lock.current = true
    const version = ++request.current
    const nextPage = current.page + 1
    setMoreLoading(true); setError(null)
    try {
      const response = await readPage(nextPage)
      if (version !== request.current || currentKey.current !== key) return
      if (!Array.isArray(response.data)) throw new Error('Invalid feed response')
      const received = supported(response.data)
      setFeed((previous) => ({ ...previous, items: [...new Map([...previous.items, ...received].map((item) => [idOf(item), item])).values()], page: nextPage, more: Boolean(response.meta?.has_more), partial: [...new Set([...previous.partial, ...(response.meta?.partial_sources || [])])] }))
      record(received, nextPage)
    } catch { if (version === request.current && currentKey.current === key) setError('more') }
    finally { if (version === request.current) { lock.current = false; setMoreLoading(false) } }
  }
  const update = (changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([name, value]) => { if (!value) next.delete(name); else next.set(name, value) })
    navigate({ pathname: location.pathname, search: next.toString(), hash: location.hash }, { preventScrollReset: true })
  }
  const reset = () => update({ tab: null, friends_only: null, cat: null, category: null, type: null, q: null })
  const openSave = (product) => {
    if (!isAuthenticated) { navigate('/auth', { state: { from: location } }); return }
    if (product.current_user?.has_picked || items.some((item) => item.product?.id === product.id && item.viewer_state?.is_saved)) { navigate('/my-picks'); return }
    setSaveProduct({ product, key })
  }
  const openFeedback = (item, action) => {
    if (!isAuthenticated) { navigate('/auth', { state: { from: location } }); return }
    setFeedback({ item, action, key })
  }
  const saved = (pick) => setFeed((previous) => ({ ...previous, items: previous.items.map((item) => item.product?.id === pick.product_id ? { ...item, viewer_state: { ...item.viewer_state, is_saved: true }, product: { ...item.product, current_user: { has_picked: true, pick_id: pick.id } } } : item) }))
  const feedbackApplied = (id, action) => {
    if (feedback?.key !== currentKey.current) return
    const target = items.find((item) => idOf(item) === id)
    setFeed((previous) => ({ ...previous, items: previous.items.filter((item) => action === 'mute_author' && target?.actor?.id ? item.actor?.id !== target.actor.id : idOf(item) !== id) }))
    setFeedback(null)
    setNotice(action === 'less_like_this' ? 'community8.prioritySaved' : action === 'mute_author' ? 'community8.authorMuted' : 'community8.cardHidden')
    setAttempt((value) => value + 1)
  }
  const card = (item) => {
    const props = { key: `${user?.id || 'guest'}-${idOf(item)}`, item, onOpenFeedback: openFeedback, onOpenSaveModal: openSave }
    switch (item.type) {
      case 'recommendation': return <RecommendationFeedCard {...props} />
      case 'discussion': return <DiscussionFeedCard {...props} />
      case 'drop': return <DropFeedCard {...props} />
      case 'catalog': return <CatalogFeedCard {...props} />
      case 'shop': return UI_FEATURES.personalStores ? <ShopFeedCard {...props} /> : null
      default: return null
    }
  }

  return <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
    <div className="flex items-start justify-between gap-3"><div><h1 className="text-2xl font-bold text-ink">{t('community.heading')}</h1><p className="mt-1 text-sm text-muted">{t('community8.description')}</p></div><button type="button" onClick={() => setGuideOpen(true)} aria-label={t('community8.guide')} className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted"><CircleHelp aria-hidden="true" size={19} /></button></div>
    <nav aria-label={t('community8.views')} className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface p-1">{[['for_you', 'community8.all'], ['friends', 'community8.friends'], ['following', 'community8.following'], ['trending', 'community8.trending']].map(([value, label]) => <button key={value} type="button" aria-current={tab === value ? 'page' : undefined} onClick={() => update({ tab: value === 'for_you' ? null : value, friends_only: null })} className={`min-h-11 min-w-0 rounded-xl px-1 text-center text-xs font-semibold sm:text-sm ${tab === value ? 'bg-brand text-on-brand' : 'text-soft hover:bg-elevated'}`}>{t(label)}</button>)}</nav>
    <div className="flex flex-wrap items-end gap-3"><label className="min-w-0 flex-1 space-y-1 text-xs text-muted"><span>{t('community8.content')}</span><select value={type} onChange={(event) => update({ type: event.target.value === 'all' ? null : event.target.value })} className="min-h-11 w-full rounded-xl border border-field-border bg-surface px-2 text-sm text-ink"><option value="all">{t('community8.allContent')}</option>{contentTypes.map((value) => <option key={value} value={value}>{t(`community8.type.${value}`)}</option>)}</select></label><label className="min-w-0 flex-1 space-y-1 text-xs text-muted"><span>{t('community8.category')}</span><select value={category} onChange={(event) => update({ cat: event.target.value === 'all' ? null : event.target.value, category: null })} className="min-h-11 w-full rounded-xl border border-field-border bg-surface px-2 text-sm text-ink"><option value="all">{t('community8.allCategories')}</option>{category !== 'all' && !categories.some((item) => item.slug === category) && <option value={category}>{category}</option>}{categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label><button type="button" disabled={busy || moreLoading} onClick={() => setAttempt((value) => value + 1)} aria-label={t('community8.refresh')} className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted disabled:opacity-50"><RefreshCw aria-hidden="true" size={17} /></button></div>
    {categoryError && <p role="status" className="text-xs text-muted">{t('community8.categoriesError')} <button className="min-h-11 text-brand underline" onClick={() => setCategoryAttempt((value) => value + 1)}>{t('community8.retry')}</button></p>}
    {hasFilters && <button type="button" onClick={reset} className="min-h-11 text-sm font-semibold text-brand underline">{t('community8.reset')}</button>}
    {notice && <p role="status" className="rounded-xl border border-brand/30 p-3 text-sm text-ink">{t(notice)}</p>}
    {busy && <p role="status" className="flex items-center justify-center gap-2 py-7 text-sm text-muted"><Loader2 aria-hidden="true" size={20} className="animate-spin" />{t(items.length ? 'community8.refreshing' : 'community8.loading')}</p>}
    {!busy && current.requiresAuth && <Card className="space-y-3 p-6 text-center"><h2 className="text-lg font-semibold text-ink">{t('community8.signInHeading')}</h2><p className="text-sm text-muted">{t(tab === 'friends' ? 'community8.signInFriends' : 'community8.signInFollowing')}</p><Link to="/auth" state={{ from: location }} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand">{t('community8.signIn')}</Link><div><button type="button" onClick={reset} className="min-h-11 text-sm text-brand underline">{t('community8.browsePublic')}</button></div></Card>}
    {error && <Card role="alert" className="space-y-3 p-5"><h2 className="font-semibold text-ink">{t(error === 'more' ? 'community8.moreError' : 'community8.loadError')}</h2><p className="text-sm text-muted">{t(items.length ? 'community8.keptCards' : 'community8.tryAgain')}</p><Button variant="outline" onClick={error === 'more' ? loadMore : () => setAttempt((value) => value + 1)} isLoading={error === 'more' ? moreLoading : busy}>{t(error === 'more' ? 'community8.retryMore' : 'community8.retry')}</Button></Card>}
    {current.partial.length > 0 && !busy && <div role="status" className="rounded-xl border border-line p-3 text-sm text-muted">{t('community8.partial')} <button type="button" onClick={() => setAttempt((value) => value + 1)} className="min-h-11 text-brand underline">{t('community8.retry')}</button></div>}
    <div className="space-y-4">{items.map(card)}</div>
    {!busy && !error && !current.requiresAuth && !current.partial.length && items.length === 0 && <Card className="space-y-3 p-6 text-center"><h2 className="text-lg font-semibold text-ink">{t('community8.emptyHeading')}</h2><p className="text-sm text-muted">{t(tab === 'friends' ? 'community8.emptyFriends' : tab === 'following' ? 'community8.emptyFollowing' : 'community8.emptyDescription')}</p><div className="flex flex-wrap justify-center gap-2">{hasFilters && <Button variant="outline" onClick={reset}>{t('community8.reset')}</Button>}<Link to={tab === 'friends' ? '/friends?tab=discover' : '/'} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand">{t(tab === 'friends' ? 'community8.findFriends' : 'community8.shop')}<ArrowRight aria-hidden="true" size={14} /></Link></div></Card>}
    {current.more && !current.requiresAuth && !busy && !error && <div className="text-center"><Button variant="outline" isLoading={moreLoading} onClick={loadMore}>{t(moreLoading ? 'community8.loadingMore' : 'community8.loadMore')}</Button></div>}
    {!busy && !error && !current.more && items.length > 0 && <p className="py-3 text-center text-xs text-muted">{t('community8.end')}</p>}
    <Dialog isOpen={guideOpen} onClose={() => setGuideOpen(false)} closeLabel={t('community8.close')} title={t('community8.guide')}><div className="space-y-4"><h3 className="font-semibold text-ink">Drop Price</h3><p className="text-sm leading-7 text-soft">{t('community8.dropExplanation')}</p><p className="text-sm leading-relaxed text-muted">{t('community8.dropCondition')}</p><Link to="/" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand">{t('community8.shop')}</Link></div></Dialog>
    {feedback?.key === key && <FeedFeedbackModal key={`${key}-${idOf(feedback.item)}`} isOpen onClose={() => setFeedback(null)} item={feedback.item} initialAction={feedback.action} onFeedbackApplied={feedbackApplied} />}
    {saveProduct?.key === key && <SaveToPicksModal key={`${user?.id}-${saveProduct.product.id}`} isOpen onClose={() => setSaveProduct(null)} product={saveProduct.product} onSaved={saved} />}
  </div>
}
