import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { getRecommendationPath } from '@/features/referrals/model/referralAttribution'
import { FeedCardShell } from './FeedCardShell'
import { FeedCaption, FeedFriendsSummary, FeedProductSummary, FeedSaveButton, FeedShareButton } from './FeedCardParts'

export function RecommendationFeedCard({ item, onOpenFeedback, onOpenSaveModal }) {
  const { t } = useLocale()
  const product = item.product
  const code = item.commerce?.recommendation_code
  const path = product && product.is_available !== false && (product.slug || product.id) ? getRecommendationPath(product, code) : null
  return <FeedCardShell item={item} onOpenFeedback={onOpenFeedback}>
    <FeedCaption text={item.content_excerpt || item.caption} />
    <FeedProductSummary product={product} commerce={item.commerce} to={path} />
    {path ? <>
      <FeedFriendsSummary item={item} />
      <div className="flex min-w-0 flex-wrap items-start gap-2 border-t border-line pt-3">
        <Link to={path} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand">{t(code ? 'feedCard.viewPick' : 'feedCard.viewProduct')}<ArrowRight size={15} aria-hidden="true" /></Link>
        <FeedSaveButton product={product} saved={item.viewer_state?.is_saved} onOpenSaveModal={onOpenSaveModal} />
        <FeedShareButton path={path} title={product.title} />
      </div>
    </> : <p className="text-sm text-muted">{t('feedCard.productUnavailable')}</p>}
  </FeedCardShell>
}
