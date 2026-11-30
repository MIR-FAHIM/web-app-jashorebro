import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Users } from 'lucide-react'
import { Avatar } from '@/shared/ui/Avatar'
import { Card } from '@/shared/ui/Card'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { resolveImageUrl } from '@/shared/lib/mediaUrl'
import { FriendActionButton } from './FriendActionButton'

export function UserCard({ user, onActionComplete }) {
  const { t } = useLocale()
  if (!user) return null
  const target = user.user || user
  const person = {
    ...target,
    relationship_status: target.relationship_status ?? user.relationship_status ?? 'none',
    friendship_id: target.friendship_id ?? user.friendship_id ?? (user.user ? user.id : null),
  }
  const name = person.name || person.username || t('friendsAction.person')
  const avatar = person.avatar_url || person.avatar || person.avatar_path || person.profile?.avatar_url || person.profile?.avatar_path || person.profile?.avatar || person.profile_photo_url || person.profile_photo_path || person.image
  const locality = person.locality || person.profile?.locality
  const bio = person.bio || person.profile?.bio
  const mutual = Number(person.mutual_friends_count)
  const path = person.username ? `/users/${encodeURIComponent(person.username)}` : null
  const identity = <>
    <Avatar name={name} src={resolveImageUrl(avatar)} size="lg" className="shrink-0" />
    <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">{name}</h3>{person.username && <p className="mt-0.5 break-all text-xs text-muted">@{person.username}</p>}
      {(locality || Number.isFinite(mutual) && mutual > 0) && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">{locality && <span className="flex min-w-0 items-start gap-1"><MapPin size={12} className="mt-0.5 shrink-0" aria-hidden="true" /><span className="break-words [overflow-wrap:anywhere]">{locality}</span></span>}{Number.isFinite(mutual) && mutual > 0 && <span className="flex items-center gap-1"><Users size={12} className="shrink-0" aria-hidden="true" />{t('friendsAction.mutual', { count: mutual })}</span>}</div>}
    </div>
  </>
  return <Card className="min-w-0 space-y-3 p-4">
    {path ? <Link to={path} aria-label={t('friendsAction.viewProfileLabel', { name })} className="flex min-h-12 min-w-0 items-start gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">{identity}</Link> : <div className="flex min-w-0 items-start gap-3">{identity}</div>}
    {bio && <p className="line-clamp-2 break-words text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">{bio}</p>}
    <div className="flex flex-wrap items-start justify-between gap-2 border-t border-line pt-3">
      {path && <Link to={`${path}#public-profile-picks-heading`} aria-label={t('friendsAction.viewPicksLabel', { name })} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-1 text-xs font-semibold text-brand">{t('friendsAction.viewPicks')}<ArrowRight size={13} aria-hidden="true" /></Link>}
      <FriendActionButton user={person} onActionComplete={onActionComplete} />
    </div>
  </Card>
}
