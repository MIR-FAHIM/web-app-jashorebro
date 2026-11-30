import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/shared/ui/Dialog'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Badge } from '@/shared/ui/Badge'
import { communityApi } from '../api/communityApi'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { translateApiError } from '@/shared/i18n/errors'
import { Flame, Users, Clock, Sparkles, CheckCircle, ArrowRight } from 'lucide-react'

export function StartDropModal({ isOpen, onClose, product, onDropCreated }) {
  const { t, formatMoney } = useLocale()
  const navigate = useNavigate()
  const basePrice = Number(product?.base_price || 0)
  const minAllowedPrice = Number(product?.supplier_allocation_price || 1)
  const defaultDiscountPrice = product?.supplier_allocation_price
    ? Number(product.supplier_allocation_price)
    : Math.max(1, basePrice > 100 ? basePrice - 100 : basePrice - 10)

  const [title, setTitle] = useState(product ? t('products11.startDefaultTitle', { title: product.title }) : '')
  const [targetParticipants, setTargetParticipants] = useState(5)
  const [groupPrice, setGroupPrice] = useState(defaultDiscountPrice)
  const [durationHours, setDurationHours] = useState(48)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [createdCampaign, setCreatedCampaign] = useState(null)

  if (!product) return null

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!title.trim()) { setError('products11.startTitleError'); return }
    if (!Number.isFinite(Number(groupPrice)) || Number(groupPrice) < 1 || Number(groupPrice) > basePrice) { setError('products11.startPriceError'); return }
    setIsSubmitting(true)
    setError('')

    try {
      const res = await communityApi.drops.create({
        product_id: product.id,
        title: title.trim(),
        target_participants: Number(targetParticipants),
        group_price: Number(groupPrice),
        duration_hours: Number(durationHours),
      })
      const campaign = res.campaign || res.data || res
      setCreatedCampaign(campaign)
      if (onDropCreated) onDropCreated(campaign)
    } catch (err) {
      setError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleModalClose = () => {
    setCreatedCampaign(null)
    setError('')
    onClose()
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleModalClose}
      title={t(createdCampaign ? 'products11.startCreatedTitle' : 'products11.startTitle')}
      closeLabel={t('products11.closeDialog')}
      description={
        createdCampaign
          ? t('products11.startCreatedDescription')
          : t('products11.startDescription')
      }
    >
      {createdCampaign ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-5 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
              <Flame size={28} />
            </div>
            <h4 className="mt-2 text-sm font-bold text-white">{createdCampaign.title}</h4>
            <p className="mt-1 text-xs text-slate-300">
              {t('products11.startTargetPrice', { count: Number(createdCampaign.target_participants), price: formatMoney(createdCampaign.group_price) })}
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleModalClose}
              className="flex-1"
            >
              {t('products11.done')}
            </Button>
            <Button
              type="button"
              variant="drop-fire"
              size="sm"
              onClick={() => {
                handleModalClose()
                navigate(`/drops/${createdCampaign.id}`)
              }}
              className="flex-1 gap-1.5 font-bold"
            >
              <Flame size={14} />
              <span>{t('products11.viewDrop')}</span>
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/50 p-3 text-xs text-red-300">
              {typeof error === 'string' ? t(error) : translateApiError(error, t, 'products11.startError')}
            </div>
          )}

          <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3.5 text-xs text-slate-300 space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Flame size={15} className="text-orange-400" />
              <span>{t('products11.startInfoTitle')}</span>
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {t('products11.startInfo')}
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300">{t('products11.campaignTitle')} *</label>
            <Input
              type="text"
              aria-label={t('products11.campaignTitle')}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('products11.campaignTitleExample')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                <Users size={12} className="text-slate-400" />
                <span>{t('products11.targetBuyers')}</span>
              </label>
              <select
                aria-label={t('products11.targetBuyers')}
                value={targetParticipants}
                onChange={(e) => setTargetParticipants(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white focus:border-brand focus:outline-none"
              >
                <option value={3}>{t('products11.buyerOption', { count: 3 })}</option>
                <option value={5}>{t('products11.buyerOption', { count: 5 })}</option>
                <option value={10}>{t('products11.buyerOption', { count: 10 })}</option>
                <option value={20}>{t('products11.buyerOption', { count: 20 })}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                <Clock size={12} className="text-slate-400" />
                <span>{t('products11.duration')}</span>
              </label>
              <select
                aria-label={t('products11.duration')}
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white focus:border-brand focus:outline-none"
              >
                <option value={24}>{t('products11.hours', { count: 24 })}</option>
                <option value={48}>{t('products11.hours', { count: 48 })}</option>
                <option value={72}>{t('products11.hours', { count: 72 })}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label className="font-semibold text-slate-300">{t('products11.discountPrice')}</label>
              <span className="text-[11px] text-slate-400">{t('products11.retailPrice', { price: formatMoney(basePrice) })}</span>
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">৳</span>
              <input
                type="number"
                aria-label={t('products11.discountPrice')}
                min={1}
                max={basePrice}
                value={groupPrice}
                onChange={(e) => setGroupPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-8 pr-4 text-sm font-bold text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-emerald-400 font-medium">
              {t('products11.potentialSavingUnit', { amount: formatMoney(Math.max(0, basePrice - Number(groupPrice))) })}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <Button type="button" variant="secondary" size="sm" onClick={handleModalClose}>
              {t('products11.cancel')}
            </Button>
            <Button
              type="submit"
              variant="drop-fire"
              size="sm"
              disabled={isSubmitting || !title.trim()}
              className="gap-1.5 font-bold"
            >
              <Flame size={14} />
              <span>{t(isSubmitting ? 'products11.launching' : 'products11.launchDrop')}</span>
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
