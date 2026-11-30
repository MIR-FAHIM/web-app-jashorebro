import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { EyeOff, MoreHorizontal, ThumbsDown, UserX } from 'lucide-react'
import { Avatar } from '@/shared/ui/Avatar'
import { useAuth } from '@/features/auth/model/authContext'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { resolveImageUrl } from '@/shared/lib/mediaUrl'
import { allowedFeedbackActions } from './FeedCardParts'

export function FeedCardShell({ item, children, onOpenFeedback, className = '' }) {
  const { user } = useAuth()
  const { t, formatDate } = useLocale()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const buttonRef = useRef(null)
  const menuId = useId()
  const actor = item.actor
  const actorName = actor?.name || actor?.username
  const profilePath = actor?.username ? `/users/${encodeURIComponent(actor.username)}` : null
  const actions = onOpenFeedback ? allowedFeedbackActions(item, user?.id) : []
  const types = { recommendation: 'recommendation', discussion: 'discussion', drop: 'drop', catalog: 'catalog', shop: 'shop' }
  const cardTitle = item.product?.title || item.drop_details?.title || actorName || t(`feedCard.type.${types[item.type] || 'catalog'}`)
  const date = item.published_at ? formatDate(item.published_at) : ''
  useEffect(() => {
    if (!menuOpen) return
    const closeOutside = (event) => { if (!menuRef.current?.contains(event.target)) setMenuOpen(false) }
    const closeOnEscape = (event) => { if (event.key === 'Escape') { setMenuOpen(false); buttonRef.current?.focus() } }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    menuRef.current?.querySelector('[data-feed-action]')?.focus()
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [menuOpen])
  return <article className={`min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5 ${className}`} data-feed-item-id={item.feed_item_id} data-content-type={item.type}>
    <div className="mb-3 flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-brand">{t(`feedCard.type.${types[item.type] || 'catalog'}`)}</p>
        {actorName && <div className="mt-2 flex min-w-0 items-start gap-2.5">{profilePath ? <Link to={profilePath} aria-label={t('feedCard.profile', { name: actorName })} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl"><Avatar name={actorName} src={resolveImageUrl(actor.avatar_url)} size="md" /></Link> : <Avatar name={actorName} src={resolveImageUrl(actor?.avatar_url)} size="md" />}
          <div className="min-w-0">{profilePath ? <Link to={profilePath} className="inline-flex min-h-11 items-center break-words text-sm font-semibold text-ink hover:text-brand [overflow-wrap:anywhere]">{actorName}</Link> : <p className="break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">{actorName}</p>}{actor.is_friend === true && <p className="text-[11px] text-muted">{t('feedCard.friend')}</p>}{date && <time dateTime={item.published_at} className="block text-xs text-muted">{date}</time>}</div>
        </div>}
        {!actorName && date && <time dateTime={item.published_at} className="mt-1 block text-xs text-muted">{date}</time>}
      </div>
      {actions.length > 0 && <div ref={menuRef} className="relative shrink-0" onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false) }}><button ref={buttonRef} type="button" aria-label={t('feedCard.moreFor', { title: cardTitle })} aria-expanded={menuOpen} aria-controls={menuOpen ? menuId : undefined} onClick={() => setMenuOpen(!menuOpen)} className="flex size-11 items-center justify-center rounded-xl text-muted hover:bg-elevated hover:text-ink"><MoreHorizontal size={19} aria-hidden="true" /></button>{menuOpen && <div id={menuId} role="group" aria-label={t('feedCard.actions')} className="absolute right-0 top-12 z-30 w-56 max-w-[calc(100vw-3rem)] overflow-hidden rounded-xl border border-line bg-elevated p-1 shadow-xl">{actions.map((action) => {
        const Icon = action === 'hide' ? EyeOff : action === 'less_like_this' ? ThumbsDown : UserX
        return <button key={action} type="button" data-feed-action onClick={() => { setMenuOpen(false); onOpenFeedback(item, action) }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-soft hover:bg-line"><Icon size={15} aria-hidden="true" className="shrink-0" /><span className="break-words">{t(`feedCard.action.${action}`, { name: actorName || t('feedCard.author') })}</span></button>
      })}</div>}</div>}
    </div>
    <div className="min-w-0 space-y-3">{children}</div>
  </article>
}
