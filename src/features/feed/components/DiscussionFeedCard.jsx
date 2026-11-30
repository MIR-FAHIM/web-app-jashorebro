import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, MessageSquare } from 'lucide-react'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { getRecommendationPath } from '@/features/referrals/model/referralAttribution'
import { FeedCardShell } from './FeedCardShell'
import { FeedCaption, FeedPhoto, FeedProductSummary, isTrue } from './FeedCardParts'

export function DiscussionFeedCard({ item, onOpenFeedback }) {
  const { t } = useLocale()
  const product = item.product
  const path = product && product.is_available !== false && (product.slug || product.id) ? `${getRecommendationPath(product)}#product-community-center` : null
  const intents = { question: 'question', experience: 'experience', deal: 'deal', alternative: 'alternative' }
  const intent = intents[item.intent_type]
  const replies = Math.max(0, Number(item.social_context?.replies_count) || 0)
  const reactions = Math.max(0, Number(item.social_context?.reactions_count) || 0)
  return <FeedCardShell item={item} onOpenFeedback={onOpenFeedback}>
    {(intent || isTrue(item.is_verified_purchase)) && <div className="flex flex-wrap items-center gap-3 text-xs text-muted">{intent && <span className="font-semibold text-soft">{t(`feedCard.intent.${intent}`)}</span>}{isTrue(item.is_verified_purchase) && <span className="inline-flex items-center gap-1"><CheckCircle2 size={14} aria-hidden="true" />{t('feedCard.verifiedBuyer')}</span>}</div>}
    <FeedCaption text={item.content_excerpt || item.caption} />
    {item.attachment_url && <FeedPhoto product={{ image: item.attachment_url }} className="max-h-64 w-full max-w-sm" label={t('feedCard.attachmentUnavailable')} />}
    <FeedProductSummary product={product} commerce={item.commerce} to={path} />
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"><p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"><span>{t('feedCard.replies', { count: replies })}</span>{reactions > 0 && <span>{t('feedCard.reactions', { count: reactions })}</span>}</p>{path ? <Link to={path} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-on-brand"><MessageSquare size={15} aria-hidden="true" />{t('feedCard.openDiscussion')}<ArrowRight size={14} aria-hidden="true" /></Link> : <p className="text-sm text-muted">{t('feedCard.productUnavailable')}</p>}</div>
  </FeedCardShell>
}
