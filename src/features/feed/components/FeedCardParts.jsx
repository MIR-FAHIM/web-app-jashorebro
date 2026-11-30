import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Check, Copy, ImageOff, Store } from 'lucide-react'
import { Button } from '@/shared/ui/Button'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { getProductImageUrl } from '@/shared/lib/mediaUrl'
import { richTextToPlain } from '@/shared/lib/richText'
import { getRecommendationPath } from '@/features/referrals/model/referralAttribution'

export const isTrue = (value) => value === true || value === 1 || value === '1'
export const numericPrice = (value) => (typeof value === 'number' || typeof value === 'string') && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null

export function FeedCaption({ text }) {
  const { t } = useLocale()
  const [expanded, setExpanded] = useState(false)
  text = richTextToPlain(text)
  if (!text) return null
  const long = text.length > 220
  return <div><p className={`${long && !expanded ? 'line-clamp-4' : ''} whitespace-pre-wrap break-words text-sm leading-relaxed text-ink [overflow-wrap:anywhere]`}>{text}</p>{long && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="min-h-11 text-xs font-semibold text-brand">{t(expanded ? 'feedCard.readLess' : 'feedCard.readMore')}</button>}</div>
}

export function allowedFeedbackActions(item, viewerId) {
  if (!item?.feed_item_id || !item?.source_id) return []
  const allowed = Array.isArray(item.allowed_actions) ? item.allowed_actions : ['hide', 'less_like_this', 'mute_author']
  return ['hide', 'less_like_this', 'mute_author'].filter((action) => allowed.includes(action) && (action !== 'mute_author' || item.actor?.id != null && String(item.actor.id) !== String(viewerId)))
}

export function FeedPhoto({ product, className = 'size-20', label }) {
  const { t } = useLocale()
  const image = getProductImageUrl(product)
  const [failed, setFailed] = useState(null)
  return image && image !== failed
    ? <img src={image} alt="" loading="lazy" onError={() => setFailed(image)} className={`shrink-0 rounded-xl border border-line bg-elevated object-contain ${className}`} />
    : <span className={`flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-line bg-elevated p-2 text-center text-[11px] text-muted ${className}`}><ImageOff aria-hidden="true" size={22} /><span>{label || t('feedCard.noPhoto')}</span></span>
}

export function FeedProductSummary({ product, commerce, to, showPrice = true, title, subtitle }) {
  const { t, formatMoney } = useLocale()
  if (!product) return null
  const hasVariants = isTrue(product.has_variants)
  const amount = numericPrice(hasVariants ? product.price_from : product.base_price ?? product.price_from ?? commerce?.price)
  const high = numericPrice(product.price_to)
  const comparison = hasVariants ? null : numericPrice(product.compare_price ?? product.original_price ?? commerce?.original_price)
  const price = amount === null ? t('feedCard.priceUnavailable')
    : hasVariants && high !== null && high > amount ? t('feedCard.priceRange', { from: formatMoney(amount), to: formatMoney(high) })
      : hasVariants ? t('feedCard.priceFrom', { price: formatMoney(amount) }) : formatMoney(amount)
  const seller = product.seller?.store_name || product.seller_name
  const inner = <>
    <FeedPhoto product={product} className="size-20 sm:size-24" />
    <div className="min-w-0 flex-1 space-y-1.5"><h3 className="break-words text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:text-base">{title || product.title || t('feedCard.productUnavailable')}</h3>
      {subtitle && <p className="break-words text-xs text-muted [overflow-wrap:anywhere]">{subtitle}</p>}
      {showPrice && <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><p className="break-words text-base font-bold text-ink [overflow-wrap:anywhere]">{price}</p>{amount !== null && comparison !== null && comparison > amount && <span className="text-xs text-muted"><span className="sr-only">{t('feedCard.previousPrice')} </span><s>{formatMoney(comparison)}</s></span>}</div>}
      {seller && <p className="flex min-w-0 items-start gap-1 text-xs text-muted"><Store aria-hidden="true" size={13} className="mt-0.5 shrink-0" /><span className="break-words [overflow-wrap:anywhere]">{seller}</span></p>}
      {showPrice && ['in_stock', 'out_of_stock'].includes(product.availability) && <p className={`text-xs ${product.availability === 'out_of_stock' ? 'text-danger' : 'text-muted'}`}>{t(product.availability === 'out_of_stock' ? 'feedCard.outOfStock' : 'feedCard.inStock')}</p>}
    </div>
  </>
  return to && product.is_available !== false
    ? <Link to={to} className="flex min-h-24 min-w-0 items-start gap-3 rounded-2xl border border-line bg-canvas p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand hover:border-brand/40">{inner}</Link>
    : <div className="flex min-w-0 items-start gap-3 rounded-2xl border border-line bg-canvas p-3">{inner}</div>
}

export function FeedSaveButton({ product, saved, onOpenSaveModal }) {
  const { t } = useLocale()
  if (!product || product.is_available === false) return null
  const isSaved = isTrue(saved) || isTrue(product.current_user?.has_picked)
  return isSaved ? <Link to="/my-picks" aria-label={t('feedCard.manageSaved', { title: product.title })} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-soft"><BookmarkCheck aria-hidden="true" size={16} />{t('feedCard.saved')}</Link>
    : onOpenSaveModal ? <Button variant="outline" size="sm" aria-label={t('feedCard.saveLabel', { title: product.title })} onClick={() => onOpenSaveModal(product)} className="text-xs"><Bookmark aria-hidden="true" size={16} />{t('feedCard.save')}</Button> : null
}

export function FeedShareButton({ path, title }) {
  const { t } = useLocale()
  const [status, setStatus] = useState('idle')
  const mounted = useRef(true)
  const latestPath = useRef(path)
  latestPath.current = path
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useLayoutEffect(() => setStatus('idle'), [path])
  if (!path) return null
  const url = `${window.location.origin}${path}`
  const copy = async () => {
    const current = path
    try { await navigator.clipboard.writeText(url); if (mounted.current && latestPath.current === current) setStatus('copied') }
    catch { if (mounted.current && latestPath.current === current) setStatus('error') }
  }
  return <div className="min-w-0"><Button variant="outline" size="sm" onClick={copy} aria-label={t('feedCard.copyLabel', { title })} className="text-xs">{status === 'copied' ? <Check aria-hidden="true" size={15} /> : <Copy aria-hidden="true" size={15} />}{t(status === 'copied' ? 'feedCard.copied' : 'feedCard.copy')}</Button>{status === 'copied' && <p role="status" className="mt-2 text-xs text-muted">{t('feedCard.linkCopied')}</p>}{status === 'error' && <div className="mt-2 space-y-2"><p role="status" className="text-xs text-danger">{t('feedCard.copyError')}</p><input aria-label={t('feedCard.manualLink')} readOnly value={url} onFocus={(event) => event.target.select()} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-2 text-xs text-soft" /></div>}</div>
}

export function FeedFriendsSummary({ item }) {
  const { t } = useLocale()
  const count = Number(item.social_context?.friends_who_picked_count)
  if (!item.product || !Number.isFinite(count) || count <= 0) return null
  return <Link to={`${getRecommendationPath(item.product)}#friends-who-picked`} className="inline-flex min-h-11 items-center text-xs font-medium text-brand">{t('feedCard.friendsPicked', { count })}</Link>
}
