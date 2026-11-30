import { useLocale } from '@/shared/i18n/LocaleProvider'
import { translateApiError } from '@/shared/i18n/errors'
import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowUpRight,
  Package,
  ShoppingBag,
  Users,
  Loader2,
  History,
  AlertTriangle,
  Flame,
} from 'lucide-react'
import { Card } from '@/shared/ui/Card'
import { Badge } from '@/shared/ui/Badge'
import { Button } from '@/shared/ui/Button'
import { Dialog } from '@/shared/ui/Dialog'
import { DropProgress } from '@/features/drops/components/DropProgress'
import { dropFacts } from '@/features/drops/model/dropLifecycle'
import { useCart } from '@/features/cart/model/cartContext'
import { checkoutApi } from '@/features/checkout/api/checkoutApi'
import { communityApi } from '@/features/community/api/communityApi'
import { OrderTimeline } from '@/features/orders/components/OrderTimeline'
import { useAuth } from '@/features/auth/model/authContext'
import { resolveImageUrl } from '@/shared/lib/mediaUrl'

export default function ActivityPage() {
  const { t, formatMoney, formatNumber, formatDate } = useLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const { orderId } = useParams()
  const { isAuthenticated, isLoading: isAuthLoading, user } = useAuth()
  const { addItem } = useCart()
  const [tab, setTab] = useState('orders')

  // Customer orders state
  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [ordersError, setOrdersError] = useState(null)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [loadingOrderDetails, setLoadingOrderDetails] = useState(false)
  const [orderDetailsError, setOrderDetailsError] = useState(null)
  const [detailAttempt, setDetailAttempt] = useState(0)
  const [cancelling, setCancelling] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  // Joined drops state
  const [joinedDrops, setJoinedDrops] = useState([])
  const [loadingDrops, setLoadingDrops] = useState(false)
  const [dropsError, setDropsError] = useState(null)
  const readError = (value, fallback) => typeof value === 'string' && value.startsWith('commerce11.') ? t(value) : translateApiError(value, t, fallback)

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true)
    setOrdersError(null)
    try {
      const res = await checkoutApi.getOrders()
      setOrders(res.data || [])
    } catch (err) {
      setOrdersError(err)
    } finally {
      setLoadingOrders(false)
    }
  }, [])

  const fetchJoinedDrops = useCallback(async () => {
    setLoadingDrops(true)
    setDropsError(null)
    try {
      const data = await communityApi.drops.getJoinedDrops()
      setJoinedDrops(Array.isArray(data) ? data : [])
    } catch (err) {
      setDropsError(err)
    } finally {
      setLoadingDrops(false)
    }
  }, [])

  useEffect(() => {
    if (!isAuthenticated || isAuthLoading) return
    fetchOrders()
    fetchJoinedDrops()
  }, [isAuthenticated, isAuthLoading, user?.id, fetchOrders, fetchJoinedDrops])

  useEffect(() => {
    let isCurrent = true
    setSelectedOrder(null)
    setOrderDetailsError(null)
    setCancelReason('')

    if (!orderId || !isAuthenticated || isAuthLoading) {
      setLoadingOrderDetails(false)
      return () => { isCurrent = false }
    }

    if (!/^[1-9]\d*$/.test(orderId)) {
      setOrderDetailsError('commerce11.orders.badLink')
      setLoadingOrderDetails(false)
      return () => { isCurrent = false }
    }

    setLoadingOrderDetails(true)
    checkoutApi.getOrder(orderId)
      .then((order) => {
        if (!order?.id) throw new Error('commerce11.orders.detailsUnavailable')
        if (isCurrent) setSelectedOrder(order)
      })
      .catch((err) => {
        if (!isCurrent) return
        setOrderDetailsError([403, 404].includes(err.status)
          ? 'commerce11.orders.notOwned'
          : err)
      })
      .finally(() => {
        if (isCurrent) setLoadingOrderDetails(false)
      })

    return () => { isCurrent = false }
  }, [orderId, isAuthenticated, isAuthLoading, user?.id, detailAttempt])

  const handleInspectOrder = (order) => {
    navigate(`/orders/${order.id}`, {
      state: { orderListFrom: { pathname: location.pathname, search: location.search, hash: location.hash } },
    })
  }

  const closeOrder = () => {
    const from = location.state?.orderListFrom
    navigate(from?.pathname === '/activity' || from?.pathname === '/orders'
      ? from
      : { pathname: '/orders', search: location.search, hash: location.hash }, { replace: true })
  }

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm(t('commerce11.orders.cancelQuestion'))) {
      return
    }

    setCancelling(true)
    try {
      const res = await checkoutApi.cancelOrder(orderId, cancelReason || 'Cancelled by customer')
      const updated = res.data

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o))
      )
      setSelectedOrder(updated)
      setCancelReason('')
    } catch (err) {
      alert(translateApiError(err, t, 'commerce11.orders.cancelError'))
    } finally {
      setCancelling(false)
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return <Badge variant="warning">{t('commerce11.status.pending')}</Badge>
      case 'awaiting_group':
        return <Badge variant="brand">{t('commerce11.status.awaiting_group')}</Badge>
      case 'group_confirmed':
        return <Badge variant="brand">{t('commerce11.status.group_confirmed')}</Badge>
      case 'processing':
        return <Badge variant="info">{t('commerce11.status.processing')}</Badge>
      case 'shipped':
        return <Badge variant="info">{t('commerce11.status.shipped')}</Badge>
      case 'delivered':
        return <Badge variant="success">{t('commerce11.status.delivered')}</Badge>
      case 'cancelled':
        return <Badge variant="danger">{t('commerce11.status.cancelled')}</Badge>
      default:
        return <Badge>{t('commerce11.status.unknown')}</Badge>
    }
  }

  if (isAuthLoading) {
    return <div role="status" className="py-12 text-center text-muted">{t('commerce11.loadingAccount')}</div>
  }

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-md space-y-4 p-7 text-center">
        <Package size={32} className="mx-auto text-brand" />
        <h1 className="text-xl font-semibold text-ink">{t('commerce11.orders.signIn')}</h1>
        <p className="text-sm leading-relaxed text-muted">{t('commerce11.orders.signInDescription')}</p>
        <Link to="/auth" state={{ from: location }} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-on-brand">{t('commerce11.signInContinue')}</Link>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('commerce11.orders.heading')}</h1>
        <p className="mt-1 text-sm text-muted">{t('commerce11.orders.description')}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card
          className={`p-4 cursor-pointer transition-all ${
            tab === 'drops' ? 'border-brand bg-brand/5 shadow-xs' : 'hover:border-field-border'
          }`}
          onClick={() => setTab('drops')}
        >
          <Flame size={19} className="mb-2 text-brand" />
          <p className="text-2xl font-bold text-ink">{formatNumber(joinedDrops.length)}</p>
          <p className="mt-0.5 text-xs text-muted font-medium">{t('commerce11.orders.joined')}</p>
        </Card>

        <Card
          className={`p-4 cursor-pointer transition-all ${
            tab === 'orders' ? 'border-emerald-500 bg-emerald-500/5 shadow-xs' : 'hover:border-field-border'
          }`}
          onClick={() => setTab('orders')}
        >
          <Package size={19} className="mb-2 text-emerald-600" />
          <p className="text-2xl font-bold text-ink">{formatNumber(orders.length)}</p>
          <p className="mt-0.5 text-xs text-muted font-medium">{t('commerce11.orders.myOrders')}</p>
        </Card>
      </div>

      <div className="flex gap-2 border-b border-line pb-3">
        {[
          ['orders', 'commerce11.orders.myOrders'],
          ['drops', 'commerce11.orders.joined'],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            aria-pressed={tab === value}
            className={`min-h-11 rounded-xl px-4 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              tab === value
                ? 'bg-ink text-canvas shadow-xs'
                : 'bg-surface text-soft hover:bg-elevated'
            }`}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {/* TAB 1: DROPS */}
      {tab === 'drops' && (
        <div className="space-y-4">
          {loadingDrops ? (
            <div className="py-12 text-center text-muted space-y-2">
              <Loader2 size={24} className="mx-auto animate-spin text-brand" />
              <p className="text-xs">{t('commerce11.orders.loadingDrops')}</p>
            </div>
          ) : dropsError ? (
            <Card className="p-6 text-center space-y-3">
              <p className="text-sm text-red-500">{readError(dropsError, 'commerce11.orders.dropsError')}</p>
              <Button variant="outline" size="sm" onClick={fetchJoinedDrops}>{t('commerce11.retry')}</Button>
            </Card>
          ) : joinedDrops.length > 0 ? (
            joinedDrops.map((drop) => {
              const facts = dropFacts(drop)
              const participants = facts.qualifying
              const price = drop.group_price ?? drop.groupPrice

              return (
                <Card key={drop.id} className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={drop.status === 'succeeded' ? 'unlocked' : 'brand'}>
                      {t(facts.notStarted ? 'commerce11.drop.scheduled' : facts.hasEnded && drop.status === 'active' ? 'commerce11.drop.finalizing' : `commerce11.drop.${drop.status === 'expired' ? 'failed' : drop.status}`)}
                    </Badge>
                    <span className="text-xs text-muted font-medium">
                      {t('commerce11.orders.qualifying', { count: participants })}
                    </span>
                  </div>

                  <Link to={`/drops/${drop.id}`} className="flex items-center gap-4">
                    {drop.image ? (
                      <img
                        src={resolveImageUrl(drop.image)}
                        alt={drop.title}
                        className="h-20 w-20 shrink-0 rounded-xl bg-elevated object-cover"
                      />
                    ) : (
                      <div className="h-20 w-20 shrink-0 rounded-xl bg-elevated flex items-center justify-center text-xs text-muted">{t('commerce11.noImage')}</div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold leading-snug text-ink hover:text-brand truncate">
                        {drop.title}
                      </h2>
                      <p className="mt-1 text-xs text-muted">{drop.category}</p>
                    </div>
                  </Link>

                  <div className="border-t border-line pt-4">
                    <DropProgress
                      tiers={drop.tiers || []}
                      currentParticipants={participants}
                      retailPrice={drop.retailPrice || drop.retail_price}
                      groupPrice={price}
                      targetParticipants={facts.target}
                      status={drop.status}
                    />
                  </div>
                  <p className="text-xs text-muted">{facts.confirmed ? t('commerce11.orders.confirmedTerms') : facts.reserved ? t('commerce11.orders.reservedTerms') : t('commerce11.orders.interestTerms')}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={`/drops/${drop.id}`}
                      className="flex min-h-11 items-center gap-1.5 text-sm text-soft hover:text-brand"
                    >{t('commerce11.orders.progress')}<ArrowUpRight size={16} />
                    </Link>
                    <Button
                      variant="outline"
                      disabled={!facts.canOrder || !drop.product?.id}
                      onClick={() => {
                        if (!dropFacts(drop).canOrder || !drop.product?.id) return
                        if (drop.requires_variant_selection || (!drop.variant && drop.product.has_active_variants)) {
                          navigate(`/drops/${drop.id}`)
                          return
                        }
                        addItem({ ...drop.product, image: drop.image }, 1, { purchase_mode: 'group_buy', campaign: drop, variant: drop.variant ? { ...drop.variant, name: drop.variant.name || drop.variant.title } : null })
                        navigate('/cart')
                      }}
                    >
                      <ShoppingBag size={16} /> {t('commerce11.orders.addConditional', { price: formatMoney(price) })}
                    </Button>
                  </div>
                </Card>
              )
            })
          ) : (
            <Card className="space-y-3 p-8 text-center">
              <Users size={28} className="mx-auto text-brand" />
              <h2 className="text-lg font-semibold text-ink">{t('commerce11.orders.emptyDrops')}</h2>
              <p className="text-sm text-muted">{t('commerce11.orders.emptyDropsDescription')}</p>
              <div className="pt-2">
                <Button onClick={() => navigate('/explore')}>{t('commerce11.orders.exploreDrops')}</Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <div className="py-12 text-center text-muted space-y-2">
              <Loader2 size={24} className="mx-auto animate-spin text-brand" />
              <p className="text-xs">{t('commerce11.orders.loading')}</p>
            </div>
          ) : ordersError ? (
            <Card className="p-6 text-center space-y-3">
              <p className="text-sm text-red-500">{readError(ordersError, 'commerce11.orders.loadError')}</p>
              <Button variant="outline" size="sm" onClick={fetchOrders}>{t('commerce11.retry')}</Button>
            </Card>
          ) : orders.length === 0 ? (
            <Card className="space-y-3 p-8 text-center">
              <Package size={28} className="mx-auto text-muted" />
              <h2 className="text-lg font-semibold text-ink">{t('commerce11.orders.empty')}</h2>
              <p className="text-sm text-muted">{t('commerce11.orders.emptyDescription')}</p>
              <div className="pt-2">
                <Button onClick={() => navigate('/explore')}>{t('commerce11.orders.explore')}</Button>
              </div>
            </Card>
          ) : (
            orders.map((order) => {
              const firstItem = order.items?.[0]
              const itemsCount = order.items?.length || 0

              return (
                <Card key={order.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <span className="font-mono font-bold text-ink text-sm">#{order.order_number}</span>
                      <p className="text-xs text-muted mt-0.5">
                        {order.created_at ? formatDate(order.created_at) : ''}
                      </p>
                    </div>

                    <div>{getStatusBadge(order.status)}</div>
                  </div>

                  <div className="space-y-2">
                    <p className="font-semibold text-ink text-sm">
                      {firstItem?.product_title || t('commerce11.item')}
                      {itemsCount > 1 ? t('commerce11.orders.moreItems', { count: itemsCount - 1 }) : ''}
                    </p>

                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{t('commerce11.orders.total')}</span>
                      <span className="font-bold text-ink text-sm">{formatMoney(order.total_amount)}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{t('commerce11.orders.destination')}</span>
                      <span className="text-soft">
                        {order.shipping_upazila}, {order.shipping_district}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2 border-t border-line">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleInspectOrder(order)}
                      className="font-medium gap-1 text-xs"
                    >
                      <History size={14} className="text-brand" />
                      <span>{t('commerce11.orders.track')}</span>
                    </Button>
                  </div>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* Customer Order Timeline Dialog */}
      <Dialog
        isOpen={Boolean(orderId)}
        onClose={closeOrder}
        title={selectedOrder ? t('commerce11.orders.tracking', { reference: selectedOrder.order_number }) : t('commerce11.orders.details')}
        description={t('commerce11.orders.timelineDescription')}
      >
        {loadingOrderDetails && (
          <div role="status" className="space-y-2 py-8 text-center text-muted">
            <Loader2 size={24} className="mx-auto animate-spin text-brand" />
            <p className="text-sm">{t('commerce11.orders.loadingOne')}</p>
          </div>
        )}
        {orderDetailsError && (
          <div className="space-y-4 py-5 text-center">
            <p role="alert" className="text-sm text-danger">{readError(orderDetailsError, 'commerce11.orders.detailError')}</p>
            <Button variant="outline" onClick={() => setDetailAttempt((attempt) => attempt + 1)}>{t('commerce11.tryAgain')}</Button>
            <Button variant="ghost" onClick={closeOrder}>{t('commerce11.orders.back')}</Button>
          </div>
        )}
        {selectedOrder && (
          <div className="space-y-4 pt-2 text-xs max-h-[75vh] overflow-y-auto pr-1">
            <div className="p-3.5 bg-elevated rounded-xl border border-line space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-muted">{t('commerce11.orders.currentStatus')}</span>
                <div>{getStatusBadge(selectedOrder.status)}</div>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{t('commerce11.orders.totalPaid')}</span>
                <span className="font-bold text-ink text-sm">{formatMoney(selectedOrder.total_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{t('commerce11.orders.deliverTo')}</span>
                <span className="text-soft font-medium text-right max-w-[240px]">
                  {selectedOrder.shipping_address}, {selectedOrder.shipping_upazila}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <h4 className="font-bold text-ink mb-2">{t('commerce11.orders.timeline')}</h4>
              {loadingOrderDetails ? (
                <div className="py-6 text-center text-muted space-y-1">
                  <Loader2 size={18} className="mx-auto animate-spin text-brand" />
                  <span className="text-[11px]">{t('commerce11.orders.loadingTimeline')}</span>
                </div>
              ) : (
                <OrderTimeline
                  histories={selectedOrder.status_histories || selectedOrder.statusHistories || []}
                  isAdmin={false}
                />
              )}
            </div>

            {['pending', 'awaiting_group'].includes(selectedOrder.status) && (
              <div className="pt-3 border-t border-line space-y-2">
                <input
                  type="text"
                  placeholder={t('commerce11.orders.cancelPlaceholder')}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full bg-surface border border-line rounded-xl px-3 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                />

                <Button
                  variant="outline"
                  size="sm"
                  disabled={cancelling}
                  onClick={() => handleCancelOrder(selectedOrder.id)}
                  className="w-full text-red-500 border-red-500/30 hover:bg-red-500/10 font-semibold"
                >
                  {cancelling ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  <span>{t('commerce11.orders.cancelThis')}</span>
                </Button>
              </div>
            )}

            <div className="pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={closeOrder}
                className="w-full"
              >{t('commerce11.close')}</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
