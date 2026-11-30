import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock } from 'lucide-react'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { dropFacts } from '@/features/drops/model/dropLifecycle'
import { FeedCardShell } from './FeedCardShell'
import { FeedProductSummary, FeedShareButton, numericPrice } from './FeedCardParts'

export function DropFeedCard({ item, onOpenFeedback }) {
  const { t, formatDate, formatMoney } = useLocale()
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(timer) }, [])
  const drop = { ...(item.drop_details || item), id: item.drop_details?.id || item.source_id || item.id, viewer_state: item.drop_details?.viewer_state || item.viewer_state }
  const facts = dropFacts(drop, now)
  const product = drop.product || item.product
  const path = drop.id ? `/drops/${encodeURIComponent(drop.id)}` : null
  const amount = numericPrice(drop.group_price ?? drop.groupPrice ?? item.commerce?.price)
  const price = amount === null ? t('feedCard.priceUnavailable') : formatMoney(amount)
  const variant = drop.variant_name || drop.product_variant_name || drop.variant?.name
  const status = drop.status === 'succeeded' ? 'succeeded' : ['cancelled', 'failed', 'expired'].includes(drop.status) ? drop.status
    : facts.notStarted ? 'scheduled' : facts.hasEnded ? 'ended' : drop.status === 'active' ? 'active' : 'unavailable'
  const previewProduct = product ? { ...product, image: drop.image || product.image || item.image } : null
  return <FeedCardShell item={item} onOpenFeedback={onOpenFeedback}>
    <p className="text-xs font-semibold text-soft">{t(`feedCard.dropStatus.${status}`)}</p>
    {previewProduct ? <FeedProductSummary product={previewProduct} to={path} showPrice={false} title={drop.title || product.title} subtitle={drop.title && drop.title !== product.title ? product.title : null} /> : <h3 className="break-words text-base font-semibold text-ink">{drop.title || t('feedCard.type.drop')}</h3>}
    {variant && <p className="break-words text-xs text-muted">{t('feedCard.dropVariant', { variant })}</p>}
    <div className="space-y-2 rounded-xl bg-brand/5 p-3">
      <p className="text-xs text-muted">{t(status === 'succeeded' ? 'feedCard.acceptedPrice' : ['failed', 'expired', 'cancelled', 'ended'].includes(status) ? 'feedCard.listedDropPrice' : 'feedCard.conditionalPrice')}</p>
      <p className="text-lg font-bold text-ink">{price}</p>
      <p className="text-sm text-soft">{facts.target > 0 ? t('feedCard.dropBuyers', { count: facts.qualifying, target: facts.target }) : t('feedCard.acceptedBuyers', { count: facts.qualifying })}</p>
      {facts.target > 0 && status === 'active' && <div role="progressbar" aria-label={t('feedCard.dropProgress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={facts.progress} aria-valuetext={t('feedCard.dropBuyers', { count: facts.qualifying, target: facts.target })} className="h-1.5 overflow-hidden rounded-full bg-line"><div style={{ width: `${facts.progress}%` }} className="h-full bg-brand" /></div>}
      <p className="text-xs leading-relaxed text-muted">{t(status === 'succeeded' ? 'feedCard.dropSucceeded' : ['failed', 'expired', 'cancelled', 'ended'].includes(status) ? 'feedCard.dropClosed' : 'feedCard.dropCondition')}</p>
    </div>
    {drop.end_at && formatDate(drop.end_at) && <p className="flex items-start gap-1.5 text-xs text-muted"><Clock size={14} aria-hidden="true" className="mt-0.5 shrink-0" /><span>{t('feedCard.dropDeadline', { date: formatDate(drop.end_at, { hour: 'numeric', minute: '2-digit' }) })}</span></p>}
    {facts.confirmed ? <p className="text-xs text-soft">{t('feedCard.yourConfirmedOrder')}</p> : facts.reserved && <p className="text-xs text-soft">{t('feedCard.yourReservation')}</p>}
    {status === 'active' && !facts.canOrder && <p className="text-xs text-muted">{t('feedCard.dropNotOrdering')}</p>}
    <div className="flex flex-wrap items-start gap-2 border-t border-line pt-3">{path && <><Link to={path} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand">{t('feedCard.viewDrop')}<ArrowRight size={15} aria-hidden="true" /></Link><FeedShareButton path={path} title={drop.title || product?.title || t('feedCard.type.drop')} /></>}</div>
  </FeedCardShell>
}
