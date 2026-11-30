import { useLocale } from '@/shared/i18n/LocaleProvider'
import { translateApiError } from '@/shared/i18n/errors'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingBag, Package, ArrowRight, Minus, Plus, Trash2 } from 'lucide-react'
import { getCartCheckoutIssue, useCart } from '@/features/cart/model/cartContext'
import { localizeCartIssue } from '@/features/checkout/model/checkoutMessages'
import { Card } from '@/shared/ui/Card'
import { Button } from '@/shared/ui/Button'
import { EmptyState } from '@/shared/patterns/EmptyState'

export default function CartPage() {
  const { t, formatMoney, formatNumber, formatDate, locale } = useLocale()
  const { items, itemCount, subtotal, updateQuantity, removeItem } = useCart()
  const navigate = useNavigate()
  const checkoutIssue = localizeCartIssue(getCartCheckoutIssue(items), t)

  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('commerce11.cart.heading')} <span className="text-lg text-muted">({formatNumber(itemCount)})</span></h1>
        <p className="mt-2 text-sm text-muted">{t('commerce11.cart.description')}</p>
      </div>
      {!items.length ? <EmptyState icon={ShoppingBag} title={t('commerce11.cart.empty')} description={t('commerce11.cart.emptyDescription')} actionLabel={t('commerce11.explore')} onAction={() => navigate('/explore')} /> : (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 space-y-3">
            {items.map((item) => {
              const lineId = item.lineId || item.id
              const title = item.title || item.name || t('commerce11.product')
              const quantityLimit = Math.min(99, Number(item.max_quantity) || 99)

              return (
                <Card key={lineId} className="min-w-0 p-4">
                  <div className="flex min-w-0 gap-3 sm:gap-4">
                    {item.image ? (
                      <img src={item.image} alt={title} className="size-16 shrink-0 rounded-xl bg-elevated object-cover sm:size-24" />
                    ) : (
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-elevated text-muted sm:size-24"><Package size={24} aria-hidden="true" /></div>
                    )}
                    <div className="min-w-0 flex-1">
                      {item.category && <p className="break-words text-xs text-muted">{item.category}</p>}
                      <h2 className="break-words text-sm font-semibold text-ink sm:text-base">{title}</h2>
                      <p className="mt-2 text-sm text-soft">{formatMoney(item.price)} <span className="text-xs text-muted">{t('commerce11.cart.each')}</span></p>
                      {item.attribution_token && <p className="mt-1 text-xs leading-relaxed text-success">{t('commerce11.cart.pickSource', { name: item.recommender_name || t('commerce11.communityMember') })}</p>}
                      {!item.attribution_token && (item.recommendation_code || item.recommender_id) && <p className="mt-1 text-xs leading-relaxed text-muted">{t('commerce11.cart.verifyPick')}</p>}
                      {item.purchase_mode === 'group_buy' && <div className="mt-2 space-y-1 text-xs leading-relaxed"><Link to={`/drops/${encodeURIComponent(item.campaign_id)}`} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-2">{item.campaign_title || t('commerce11.cart.viewDrop')}</Link><p className="text-muted">{t('commerce11.cart.dropTerms')}</p></div>}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                    <div className="flex items-center rounded-xl border border-field-border">
                      <Button variant="ghost" size="icon" aria-label={t('commerce11.cart.decrease', { title })} disabled={item.quantity <= 1} onClick={() => updateQuantity(lineId, item.quantity - 1)}><Minus size={16} /></Button>
                      <span className="min-w-8 text-center text-sm tabular-nums text-ink" aria-live="polite">{formatNumber(item.quantity)}</span>
                      <Button variant="ghost" size="icon" aria-label={t('commerce11.cart.increase', { title })} disabled={item.quantity >= quantityLimit} onClick={() => updateQuantity(lineId, item.quantity + 1)}><Plus size={16} /></Button>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold tabular-nums text-ink" aria-label={t('commerce11.cart.itemSubtotal', { price: formatMoney(item.price * item.quantity) })}>{formatMoney(item.price * item.quantity)}</p>
                      <Button variant="ghost" size="icon" aria-label={t('commerce11.cart.remove', { title })} onClick={() => removeItem(lineId)}><Trash2 size={18} /></Button>
                    </div>
                  </div>
                  {item.quantity >= quantityLimit && <p role="status" className="mt-2 text-xs text-muted">{t('commerce11.cart.maximum', { count: quantityLimit })}</p>}
                </Card>
              )
            })}
          </div>
          <Card className="h-fit min-w-0 p-5 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold text-ink">{t('commerce11.summary')}</h2>
            <div className="my-4 flex flex-wrap justify-between gap-2 text-sm"><span className="text-muted">{t('commerce11.cart.estimated')}</span><span className="font-semibold tabular-nums text-ink">{formatMoney(subtotal)}</span></div>
            <p className="mb-2 text-xs text-muted">{t('commerce11.cart.countDelivery', { count: itemCount })}</p>
            <p className="mb-5 text-xs leading-relaxed text-muted">{t('commerce11.cart.checks')}</p>
            {checkoutIssue && <p role="alert" className="mb-4 rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs leading-relaxed text-warning">{checkoutIssue}</p>}
            <Button className="w-full" disabled={Boolean(checkoutIssue)} onClick={() => navigate('/checkout')}>{t('commerce11.cart.checkout')}<ArrowRight size={17} className="shrink-0" /></Button>
            <Link to="/explore" className="mt-3 flex min-h-11 items-center justify-center text-sm text-muted hover:text-ink">{t('commerce11.cart.keepShopping')}</Link>
          </Card>
        </div>
      )}
    </div>
  )
}
