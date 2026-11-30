import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { EyeOff, ThumbsDown, UserX } from 'lucide-react'
import { Dialog } from '@/shared/ui/Dialog'
import { Button } from '@/shared/ui/Button'
import { useAuth } from '@/features/auth/model/authContext'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { communityApi } from '@/features/community/api/communityApi'
import { allowedFeedbackActions } from './FeedCardParts'

function FeedbackDialog({ isOpen, onClose, item, onFeedbackApplied, initialAction }) {
  const { user, isAuthenticated } = useAuth()
  const { t } = useLocale()
  const location = useLocation()
  const navigate = useNavigate()
  const id = useId()
  const allowed = allowedFeedbackActions(item, user?.id)
  const [action, setAction] = useState(allowed.includes(initialAction) ? initialAction : null)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const busy = useRef(false)
  const mounted = useRef(true)
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const name = item.actor?.name || item.actor?.username || t('feedCard.author')
  const cardTitle = item.product?.title || item.drop_details?.title || item.actor?.name
  const close = () => { if (!busy.current) onClose() }
  const save = async (event) => {
    event.preventDefault()
    if (busy.current || !allowed.includes(action)) return
    if (!isAuthenticated) { onClose(); navigate('/auth', { state: { from: location } }); return }
    busy.current = true
    setPending(true)
    setError(false)
    try {
      await communityApi.feed.addFeedback({ feed_item_id: item.feed_item_id, content_type: item.type, source_id: item.source_id, action, target_author_id: action === 'mute_author' ? item.actor.id : null, reason: reason.trim() || null })
      if (!mounted.current) return
      onFeedbackApplied?.(item.feed_item_id, action)
      onClose()
    } catch { if (mounted.current) setError(true) }
    finally { busy.current = false; if (mounted.current) setPending(false) }
  }
  return <Dialog isOpen={isOpen} onClose={close} title={t('feedCard.feedbackTitle')} description={cardTitle ? t('feedCard.feedbackFor', { title: cardTitle }) : t('feedCard.feedbackDescription')} closeLabel={t('feedCard.closeFeedback')}>
    <form onSubmit={save} className="space-y-4">
      {error && <p role="alert" className="rounded-xl border border-danger/30 p-3 text-sm text-danger">{t('feedCard.feedbackError')}</p>}
      {allowed.length > 0 ? <><fieldset disabled={pending} className="space-y-2"><legend className="mb-2 text-sm font-semibold text-ink">{t('feedCard.feedbackChoose')}</legend>{allowed.map((option) => {
        const Icon = option === 'hide' ? EyeOff : option === 'less_like_this' ? ThumbsDown : UserX
        return <label key={option} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 ${option === action ? 'border-brand bg-brand/5' : 'border-line'}`}><input type="radio" name={`${id}-action`} checked={option === action} onChange={() => setAction(option)} className="mt-1 size-4 shrink-0" /><Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" /><span className="min-w-0"><span className="block break-words text-sm font-semibold text-ink">{t(`feedCard.action.${option}`, { name })}</span><span className="mt-1 block text-xs leading-relaxed text-muted">{t(`feedCard.feedback.${option}`)}</span></span></label>
      })}</fieldset><div className="space-y-2"><label htmlFor={`${id}-reason`} className="block text-sm font-medium text-ink">{t('feedCard.feedbackReason')}</label><textarea id={`${id}-reason`} rows={2} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} disabled={pending} className="w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink" /></div></> : <p className="text-sm text-muted">{t('feedCard.feedbackUnavailable')}</p>}
      <div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={pending} onClick={close}>{t('feedCard.cancel')}</Button>{allowed.length > 0 && <Button type="submit" isLoading={pending} disabled={!allowed.includes(action)}>{t(pending ? 'feedCard.feedbackSaving' : 'feedCard.feedbackConfirm')}</Button>}</div>
    </form>
  </Dialog>
}

export function FeedFeedbackModal(props) {
  const { user } = useAuth()
  if (!props.isOpen || !props.item) return null
  return <FeedbackDialog key={JSON.stringify([user?.id ?? null, props.item.feed_item_id])} {...props} />
}
