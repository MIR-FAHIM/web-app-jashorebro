import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, Clock, UserCheck, UserPlus } from 'lucide-react'
import { Button } from '@/shared/ui/Button'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { useAuth } from '@/features/auth/model/authContext'
import { useFriends } from '../model/friendsContext'

const statuses = new Set(['none', 'self', 'friends', 'pending_sent', 'pending_received', 'blocked'])
const readStatus = (status, fallback = 'none') => statuses.has(status) ? status : fallback

function FriendAction({ user, onStatusChange, onActionComplete, size = 'sm', className = '' }) {
  const { user: currentUser, isAuthenticated, isLoading: authLoading } = useAuth()
  const friends = useFriends()
  const { t } = useLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const confirmId = useId()
  const initialStatus = readStatus(user.relationship_status)
  const initialFriendshipId = user.friendship_id ?? null
  const [relationship, setRelationship] = useState({ status: initialStatus, friendshipId: initialFriendshipId })
  const [pending, setPending] = useState(false)
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const busy = useRef(false)
  const mounted = useRef(true)
  const appliedRelationshipRevision = useRef(0)
  const relationshipUpdate = friends.relationshipUpdates?.[String(user.id)]
  const latestRelationshipUpdate = useRef(relationshipUpdate)
  latestRelationshipUpdate.current = relationshipUpdate
  const name = user.name || user.username || t('friendsAction.person')
  const isSelf = initialStatus === 'self' || (currentUser?.id != null && user.id != null && String(currentUser.id) === String(user.id))

  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useLayoutEffect(() => {
    if (busy.current) return
    setRelationship({ status: initialStatus, friendshipId: initialFriendshipId })
    setConfirmRemoval(false)
    setError('')
  }, [initialStatus, initialFriendshipId])
  useLayoutEffect(() => {
    if (busy.current || !isAuthenticated || user.id == null) return
    if (relationshipUpdate) {
      if (Number(relationshipUpdate.revision) > appliedRelationshipRevision.current) {
        appliedRelationshipRevision.current = Number(relationshipUpdate.revision)
        setRelationship({ status: readStatus(relationshipUpdate.relationship_status), friendshipId: relationshipUpdate.friendship_id ?? null })
        setConfirmRemoval(false)
      }
      return
    }
    const matches = (entry) => String(entry.user?.id ?? entry.id) === String(user.id)
    const incoming = friends.incomingRequests?.find(matches)
    const outgoing = friends.outgoingRequests?.find(matches)
    const confirmed = friends.friends?.find(matches)
    // A filtered or paginated list cannot prove an absent relationship.
    if (confirmed) setRelationship({ status: 'friends', friendshipId: confirmed.friendship_id ?? null })
    else if (incoming) setRelationship({ status: 'pending_received', friendshipId: incoming.id ?? incoming.friendship_id })
    else if (outgoing) setRelationship({ status: 'pending_sent', friendshipId: outgoing.id ?? outgoing.friendship_id })
  }, [isAuthenticated, user.id, friends.friends, friends.incomingRequests, friends.outgoingRequests, friends.relationshipRevision, relationshipUpdate])

  const run = async (action) => {
    if (authLoading || busy.current) return
    if (!isAuthenticated) { navigate('/auth', { state: { from: location } }); return }
    if (isSelf || relationship.status === 'blocked') return
    if (['accept', 'decline', 'cancel'].includes(action) && !relationship.friendshipId) return
    busy.current = true
    setPending(true)
    setError('')
    setNotice('')
    let response
    let nextStatus
    try {
      if (action === 'send') response = await friends.sendRequest({ recipient_id: user.id, username: user.username })
      else if (action === 'accept') response = await friends.acceptRequest(relationship.friendshipId)
      else if (action === 'decline') response = await friends.declineRequest(relationship.friendshipId)
      else if (action === 'cancel') response = await friends.cancelRequest(relationship.friendshipId)
      else if (action === 'remove') response = await friends.unfriend(user.id)
      else return
      const data = response?.data || response || {}
      appliedRelationshipRevision.current = Math.max(appliedRelationshipRevision.current, Number(latestRelationshipUpdate.current?.revision) || 0)
      nextStatus = readStatus(response?.relationship_status ?? data.relationship_status, action === 'send' ? 'pending_sent' : action === 'accept' ? 'friends' : 'none')
      const nextId = response?.friendship_id ?? data.friendship_id ?? data.friendship?.id ?? (nextStatus === 'friends' ? relationship.friendshipId : null)
      if (mounted.current) {
        setRelationship({ status: nextStatus, friendshipId: nextId })
        setConfirmRemoval(false)
        setNotice(onActionComplete ? '' : `friendsAction.result.${action}`)
      }
    } catch {
      if (mounted.current) setError(`friendsAction.error.${action}`)
    } finally {
      busy.current = false
      if (mounted.current) setPending(false)
    }
    if (nextStatus !== undefined) {
      // Refreshing the shared requests can remove this row before the action returns.
      onStatusChange?.(nextStatus, response)
      onActionComplete?.({ action, user: { id: user.id, username: user.username, name }, response, accountId: currentUser?.id })
    }
  }

  if (isSelf) return null
  const status = relationship.status
  const buttonClass = `min-h-11 text-xs ${className}`
  return <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-center gap-2">
      {!isAuthenticated ? <Button size={size} disabled={authLoading} onClick={() => navigate('/auth', { state: { from: location } })} className={buttonClass}><UserPlus size={15} aria-hidden="true" />{t('friendsAction.signIn')}</Button>
        : status === 'blocked' ? <p className="text-xs text-muted">{t('friendsAction.unavailable')}</p>
          : status === 'friends' ? confirmRemoval ? <div role="group" aria-labelledby={confirmId} className="space-y-2">
            <p id={confirmId} className="text-xs leading-relaxed text-muted">{t('friendsAction.removeQuestion', { name })}</p>
            <div className="flex flex-wrap gap-2"><Button size={size} variant="danger" disabled={pending || user.id == null} onClick={() => run('remove')} aria-label={t('friendsAction.removeLabel', { name })} className={buttonClass}>{t('friendsAction.remove')}</Button><Button size={size} variant="outline" disabled={pending} onClick={() => setConfirmRemoval(false)} className={buttonClass}>{t('friendsAction.keep')}</Button></div>
          </div> : <Button size={size} variant="outline" disabled={pending} aria-label={t('friendsAction.manage', { name })} onClick={() => { setConfirmRemoval(true); setError(''); setNotice('') }} className={buttonClass}><UserCheck size={15} aria-hidden="true" />{t('friendsAction.friends')}</Button>
            : status === 'pending_received' ? relationship.friendshipId ? <><Button size={size} disabled={pending} onClick={() => run('accept')} aria-label={t('friendsAction.acceptLabel', { name })} className={buttonClass}><Check size={15} aria-hidden="true" />{t('friendsAction.accept')}</Button><Button size={size} variant="outline" disabled={pending} onClick={() => run('decline')} aria-label={t('friendsAction.declineLabel', { name })} className={buttonClass}>{t('friendsAction.decline')}</Button></>
              : <Link to="/friends?tab=requests" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-semibold text-soft">{t('friendsAction.manageRequests')}</Link>
              : status === 'pending_sent' ? relationship.friendshipId ? <Button size={size} variant="outline" disabled={pending} onClick={() => run('cancel')} aria-label={t('friendsAction.cancelLabel', { name })} className={buttonClass}><Clock size={15} aria-hidden="true" />{t('friendsAction.cancel')}</Button>
                : <Link to="/friends?tab=requests" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-semibold text-soft">{t('friendsAction.manageRequests')}</Link>
                : <Button size={size} disabled={pending || (user.id == null && !user.username)} onClick={() => run('send')} aria-label={t('friendsAction.addLabel', { name })} className={buttonClass}><UserPlus size={15} aria-hidden="true" />{t('friendsAction.add')}</Button>}
    </div>
    {pending ? <p role="status" className="text-xs text-muted">{t('friendsAction.updating')}</p> : status === 'pending_sent' && !notice ? <p className="text-xs text-muted">{t('friendsAction.sent')}</p> : status === 'pending_received' && !notice ? <p className="text-xs text-muted">{t('friendsAction.incoming')}</p> : null}
    {notice && <p role="status" className="text-xs text-muted">{t(notice)}</p>}
    {error && <p role="alert" className="max-w-sm text-xs leading-relaxed text-danger">{t(error)}</p>}
  </div>
}

export function FriendActionButton({ user, userId, targetUserId, username, initialStatus = 'none', friendshipId = null, ...props }) {
  const { user: currentUser } = useAuth()
  const target = user || { id: userId ?? targetUserId, username, relationship_status: initialStatus, friendship_id: friendshipId }
  return <FriendAction key={JSON.stringify([currentUser?.id ?? null, target.id ?? target.username])} user={target} {...props} />
}
