import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Wallet, ArrowUpRight, Receipt } from 'lucide-react'
import { Card } from '@/shared/ui/Card'
import { Badge } from '@/shared/ui/Badge'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Dialog } from '@/shared/ui/Dialog'
import { PageHeader } from '@/shared/patterns/PageHeader'
import { communityApi } from '@/features/community/api/communityApi'
import { useAuth } from '@/features/auth/model/authContext'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { translateApiError } from '@/shared/i18n/errors'

const list = (response, name) => {
  const items = response?.[name] ?? response?.data
  if (!Array.isArray(items)) throw new Error('The earnings response could not be read. Please retry.')
  return items
}
const emptyForm = { amount: '', payout_method: 'bkash', account_number: '' }
const statuses = new Set(['pending', 'available', 'reserved', 'paid', 'completed', 'approved', 'processing', 'rejected', 'cancelled', 'reversed'])
const events = new Set(['credit_pending', 'release_available', 'reversal', 'payout_reserved', 'payout_paid', 'payout_rejected'])
const attemptStorageKey = (accountKey) => 'jb_payout_attempt_v1:' + accountKey

async function getPayoutAttempt(accountKey, payload, previous) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([accountKey, payload])))
  const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  let stored
  try { stored = JSON.parse(sessionStorage.getItem(attemptStorageKey(accountKey)) || 'null') } catch { /* Storage may be unavailable. */ }
  const candidate = previous?.fingerprint === fingerprint ? previous : stored?.fingerprint === fingerprint && typeof stored.key === 'string' ? stored : null
  const attempt = candidate ?? { fingerprint, key: crypto.randomUUID() }
  try { sessionStorage.setItem(attemptStorageKey(accountKey), JSON.stringify(attempt)) } catch { /* The in-memory key still protects retries. */ }
  return attempt
}

export default function EarningsPage() {
  const { t, formatMoney: formatCurrency, formatDate, formatNumber } = useLocale()
  const dateText = (value) => formatDate(value, { hour: 'numeric', minute: '2-digit' }) || '—'
  const statusText = (value) => t(`accounts11.status.${statuses.has(value) ? value : 'unknown'}`)
  const eventKey = (value) => events.has(value) ? value : 'unknown'
  const { isAuthenticated, isLoading: authLoading, user } = useAuth()
  const location = useLocation()
  const accountKey = isAuthenticated ? String(user?.id ?? '') : ''
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [page, setPage] = useState(1)
  const [moreBusy, setMoreBusy] = useState(false)
  const [moreError, setMoreError] = useState('')
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [payoutError, setPayoutError] = useState('')
  const [notice, setNotice] = useState('')
  const requestVersion = useRef(0)
  const payoutAttempt = useRef(null)
  const actionBusy = useRef(false)
  const currentAccount = useRef(accountKey)
  currentAccount.current = accountKey

  useEffect(() => { setNotice(''); payoutAttempt.current = null }, [accountKey])

  useEffect(() => {
    const version = ++requestVersion.current
    setModal(false)
    setPayoutError('')
    setPage(1)
    setMoreError('')
    if (!accountKey || authLoading) { setData(null); setLoading(authLoading); return }
    setLoading(true)
    setError('')
    Promise.all([
      communityApi.earnings.getBalance(), communityApi.earnings.getLedger(1),
      communityApi.earnings.getPayoutHistory(),
    ]).then(([balanceResponse, ledgerResponse, payoutResponse]) => {
      if (version !== requestVersion.current) return
      const balances = balanceResponse.balances ?? balanceResponse.data ?? balanceResponse
      for (const key of ['pending', 'available', 'reserved_for_payout', 'paid']) {
        if (!Number.isFinite(Number(balances[key]))) throw new Error('Balances could not be verified. Please retry.')
      }
      setData({ accountKey, balances, ledger: list(ledgerResponse, 'entries'), payouts: list(payoutResponse, 'payouts'), meta: ledgerResponse.meta })
    }).catch((err) => { if (version === requestVersion.current) setError(err) })
      .finally(() => { if (version === requestVersion.current) setLoading(false) })
    return () => { requestVersion.current += 1 }
  }, [accountKey, authLoading, reload])

  const current = data?.accountKey === accountKey ? data : null
  const balances = current?.balances
  const minimum = Number(balances?.minimum_payout ?? 50)
  const available = Number(balances?.available ?? 0)
  const recovery = Number(balances?.outstanding_recovery ?? 0)
  const ready = Boolean(current && !loading && !error)

  const loadMore = async () => {
    if (moreBusy || !ready) return
    const version = requestVersion.current
    setMoreBusy(true)
    setMoreError('')
    try {
      const response = await communityApi.earnings.getLedger(page + 1)
      const entries = list(response, 'entries')
      if (version !== requestVersion.current) return
      setData((previous) => ({ ...previous, ledger: [...previous.ledger, ...entries.filter((entry) => !previous.ledger.some((old) => old.id === entry.id))], meta: response.meta }))
      setPage((value) => value + 1)
    } catch (err) { if (version === requestVersion.current) setMoreError(err) }
    finally { setMoreBusy(false) }
  }

  const requestPayout = async (event) => {
    event.preventDefault()
    if (actionBusy.current || !ready) return
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount < minimum || Math.abs(Math.round(amount * 100) - amount * 100) > 0.000001) {
      setPayoutError({ key: 'accounts11.payoutMinimumError', minimum }); return
    }
    if (amount > available) { setPayoutError({ key: 'accounts11.payoutBalanceError' }); return }
    if (!form.account_number.trim()) { setPayoutError({ key: 'accounts11.payoutAccountError' }); return }
    const payload = { amount, payout_method: form.payout_method, account_number: form.account_number.trim() }
    const submittedAccount = accountKey
    actionBusy.current = true
    setSubmitting(true)
    setPayoutError('')
    try {
      payoutAttempt.current = await getPayoutAttempt(accountKey, payload, payoutAttempt.current)
      if (currentAccount.current !== submittedAccount) return
      const response = await communityApi.earnings.requestPayout({ ...payload, idempotency_key: payoutAttempt.current.key })
      if (currentAccount.current !== submittedAccount) return
      const payout = response.payout ?? response.data ?? response
      setNotice({ key: 'accounts11.payoutReceived', id: payout.id || null })
      payoutAttempt.current = null
      try { sessionStorage.removeItem(attemptStorageKey(accountKey)) } catch { /* Optional retry storage. */ }
      setForm(emptyForm)
      setModal(false)
      setReload((value) => value + 1)
    } catch (err) {
      if (currentAccount.current === submittedAccount) setPayoutError({ error: err })
    } finally { actionBusy.current = false; setSubmitting(false) }
  }

  if (authLoading) return <p role="status" className="p-8 text-sm text-slate-400">{t('accounts11.loadingAccount')}</p>
  if (!isAuthenticated) return (
    <Card className="mx-auto mt-10 max-w-md space-y-4 p-6 text-center">
      <Wallet size={36} className="mx-auto text-brand" />
      <h1 className="text-xl font-bold">{t('accounts11.earningsTitle')}</h1>
      <p className="text-sm text-slate-400">{t('accounts11.earningsSignIn')}</p>
      <Link to="/auth" state={{ from: location }} className="inline-block"><Button>{t('accounts11.signInContinue')}</Button></Link>
    </Card>
  )

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={t('accounts11.earningsTitle')} subtitle={t('accounts11.earningsSubtitle')} />
        <Button disabled={!ready || available < minimum || recovery > 0 || balances?.reconciliation_required} onClick={() => {
          setPayoutError(''); setForm({ ...emptyForm, amount: available.toFixed(2) }); setModal(true)
        }}><ArrowUpRight size={16} />{t('accounts11.requestPayout')}</Button>
      </div>
      {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-950/40 p-3 text-sm text-emerald-300">{t(notice.key, { id: notice.id ? `#${formatNumber(notice.id)}` : '' })}</p>}
      {loading && <p role="status" className="rounded-xl border border-slate-800 p-5 text-sm text-slate-400">{t('accounts11.checkingBalances')}</p>}
      {error && <Card role="alert" className="space-y-3 p-5"><p className="text-sm text-red-300">{translateApiError(error, t, 'accounts11.earningsLoadError')}</p><Button onClick={() => setReload((value) => value + 1)}>{t('accounts11.retryEarnings')}</Button></Card>}
      {ready && <>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4">
          {[
            [t('accounts11.available'), balances.available, t('accounts11.availableDetail', { amount: formatCurrency(minimum) })],
            [t('accounts11.pendingEligibility'), balances.pending, t('accounts11.pendingDetail')],
            [t('accounts11.reserved'), balances.reserved_for_payout, t('accounts11.reservedDetail')],
            [t('accounts11.paidOut'), balances.paid, t('accounts11.paidDetail')],
          ].map(([label, amount, detail]) => <Card key={label} className="space-y-2 p-4"><h2 className="text-xs font-semibold text-slate-400">{label}</h2><p className="break-words text-2xl font-bold text-white">{formatCurrency(amount)}</p><p className="text-xs text-slate-400">{detail}</p></Card>)}
        </div>
        {recovery > 0 && <Card role="status" className="space-y-1 border-amber-500/30 p-4"><h2 className="font-semibold text-amber-300">{t('accounts11.recoveryTitle', { amount: formatCurrency(recovery) })}</h2><p className="text-sm text-slate-300">{t('accounts11.recoveryDetail')}</p></Card>}
        {balances.reconciliation_required && <Card role="alert" className="p-4 text-sm text-amber-300">{t('accounts11.reconciliation')}</Card>}
        {Number(balances.reserved_for_payout) > 0 && Number(balances.payout_shortfall) > 0 && <Card role="status" className="p-4 text-sm text-amber-300">{t('accounts11.payoutShortfall')}</Card>}
        <p className="text-xs leading-relaxed text-slate-400">{t('accounts11.earningsPolicy')}</p>
        <section className="space-y-3" aria-labelledby="payout-history-title">
          <h2 id="payout-history-title" className="font-semibold">{t('accounts11.payoutCount', { count: current.payouts.length })}</h2>
          {current.payouts.length === 0 ? <Card className="p-5 text-sm text-slate-400">{t('accounts11.noPayouts')}</Card> : current.payouts.map((payout) => <Card key={payout.id} className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><strong>{t('accounts11.payoutRequestNumber', { id: formatNumber(payout.id), amount: formatCurrency(payout.amount) })}</strong><Badge>{statusText(payout.status)}</Badge></div>
            <p className="break-words text-slate-300">{t(`accounts11.method.${['bkash', 'nagad', 'bank_transfer'].includes(payout.payout_method) ? payout.payout_method : 'unknown'}`)} · {payout.account_details?.account_number ?? payout.account_identifier ?? t('accounts11.accountUnavailable')}</p>
            <p className="text-xs text-slate-400">{t('accounts11.requestedDate', { date: dateText(payout.created_at) })}</p>
            {payout.transaction_reference && <p className="break-all text-xs">{t('accounts11.transferReference', { reference: payout.transaction_reference })}</p>}
            {payout.admin_notes && <p className="break-words text-xs text-slate-400">{t('accounts11.reviewNote', { note: payout.admin_notes })}</p>}
          </Card>)}
        </section>
        <section className="space-y-3" aria-labelledby="earnings-history-title">
          <h2 id="earnings-history-title" className="flex items-center gap-2 font-semibold"><Receipt size={17} />{t('accounts11.earningsActivity')}</h2>
          <p className="text-xs text-slate-400">{t('accounts11.activityExplanation')}</p>
          {current.ledger.length === 0 ? <Card className="p-5 text-sm text-slate-400">{t('accounts11.noEarnings')}</Card> : current.ledger.map((entry) => <Card key={entry.id} className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><strong>{t(`accounts11.event.${eventKey(entry.type)}`)}</strong><span className="font-semibold">{formatCurrency(entry.amount)}</span></div>
            <p className="break-words text-slate-300">{entry.notes ?? t(`accounts11.eventDetail.${eventKey(entry.type)}`)}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400"><span>{dateText(entry.occurred_at ?? entry.created_at)}</span><Badge>{statusText(entry.status)}</Badge></div>
            {entry.order && <Link className="inline-flex min-h-11 items-center text-xs text-brand underline" to={'/orders/' + entry.order_id}>{t('accounts11.orderNumber', { id: entry.order.order_number ?? '#' + formatNumber(entry.order_id) })}{entry.order_item?.product_title ? ' · ' + entry.order_item.product_title : ''}</Link>}
            {entry.payout_request_id && <p className="text-xs text-slate-400">{t('accounts11.payoutNumber', { id: formatNumber(entry.payout_request_id) })}</p>}
          </Card>)}
          {moreError && <p role="alert" className="text-sm text-red-300">{translateApiError(moreError, t, 'accounts11.earningsMoreError')}</p>}
          {page < Number(current.meta?.last_page ?? 1) && <Button variant="secondary" disabled={moreBusy} onClick={loadMore}>{t(moreBusy ? 'accounts11.loading' : moreError ? 'accounts11.retryActivity' : 'accounts11.moreActivity')}</Button>}
        </section>
      </>}
      {modal && <Dialog isOpen title={t('accounts11.payoutTitle')} description={t('accounts11.payoutDescription')} closeLabel={t('accounts11.closePayout')} onClose={() => { if (!actionBusy.current) setModal(false) }}>
        <form noValidate onSubmit={requestPayout} className="space-y-4">
          {payoutError && <p role="alert" className="rounded-xl bg-red-950/40 p-3 text-sm text-red-300">{payoutError.key ? t(payoutError.key, { amount: formatCurrency(payoutError.minimum) }) : translateApiError(payoutError.error, t, 'accounts11.payoutUnconfirmed')}</p>}
          <label className="block space-y-2 text-sm"><span>{t('accounts11.payoutMethod')}</span><select disabled={submitting} value={form.payout_method} onChange={(event) => setForm((previous) => ({ ...previous, payout_method: event.target.value }))} className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-3"><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="bank_transfer">{t('accounts11.method.bank_transfer')}</option></select></label>
          <label className="block space-y-2 text-sm"><span>{t(form.payout_method === 'bank_transfer' ? 'accounts11.bankAccount' : 'accounts11.mobileAccount')}</span><Input required maxLength={50} autoComplete="off" disabled={submitting} value={form.account_number} onChange={(event) => setForm((previous) => ({ ...previous, account_number: event.target.value }))} /></label>
          <label className="block space-y-2 text-sm"><span>{t('accounts11.amountBDT')}</span><Input type="number" required min={minimum} max={available} step="0.01" disabled={submitting} value={form.amount} onChange={(event) => setForm((previous) => ({ ...previous, amount: event.target.value }))} /></label>
          <p className="text-xs text-slate-400">{t('accounts11.minimumAvailable', { minimum: formatCurrency(minimum), available: formatCurrency(available) })}</p>
          <div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={submitting} onClick={() => setModal(false)}>{t('accounts11.cancel')}</Button><Button type="submit" disabled={submitting || !ready}>{t(submitting ? 'accounts11.submitting' : 'accounts11.submitPayout')}</Button></div>
        </form>
      </Dialog>}
    </div>
  )
}
