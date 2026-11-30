// Translate recognized system templates only. Names, product titles, references,
// free-form review notes and unrecognized authored notification content stay intact.
export function localizedNotification(item, { locale, t, formatMoney }) {
  const original = { title: item.title || item.data?.title || '', message: item.message || item.data?.message || '' }
  if (locale !== 'bn') return original
  const event = item.event || item.data?.event || ''
  const text = original.message
  let match
  const result = (key, values = {}, titleValues = values) => ({ title: t(`accounts11.notification.${key}.title`, titleValues), message: t(`accounts11.notification.${key}.message`, values) })
  if (event === 'auth.customer_welcome' && text === 'Your account is ready. Explore curated products and join volume drops across Jashore.') return result('welcome')
  if (event === 'order.created' && (match = /^Your order #(.+) has been received and is being processed \(BDT ([\d.,]+)\)\.$/.exec(text))) return result('orderCreated', { id: match[1], amount: formatMoney(Number(match[2].replaceAll(',', ''))) })
  if (event === 'order.created' && (match = /^Your in-store purchase #(.+) for BDT ([\d.,]+) has been recorded\.$/.exec(text))) return result('storeOrder', { id: match[1], amount: formatMoney(Number(match[2].replaceAll(',', ''))) })
  if (event === 'order.cancelled' && (match = /^Your order #(.+) has been cancelled\.\s*([\s\S]*)$/.exec(text))) return result('orderCancelled', { id: match[1], note: match[2] })
  if (event === 'order.status_updated' && (match = /^Your order status is now ([^.]+)\.\s*([\s\S]*)$/.exec(text))) {
    const status = match[1].toLowerCase().replaceAll(' ', '_')
    const known = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'awaiting_drop', 'refunded'].includes(status)
    const orderId = /^Order #(.+) Update$/.exec(original.title)?.[1] || ''
    return result('orderStatus', { id: orderId, status: known ? t(`accounts11.status.${status}`) : match[1], note: match[2] })
  }
  if (event === 'group_buy.unlocked' && (match = /^The volume drop for '(.+)' hit its target of (\d+) participants! Your order is now confirmed\.$/.exec(text))) return result('dropUnlocked', { title: match[1], count: Number(match[2]) })
  if (event === 'group_buy.cancelled' && (match = /^The Price Drop '(.+)' ended before its target\. Your conditional order was cancelled and stock released\. If payment was recorded, a separate refund review is required; no refund is sent by this action\.$/.exec(text))) return result('dropCancelled', { title: match[1] })
  if (event === 'community.new_pick' && (match = /^Check out (.+)'s recommendation for (.+)\.$/.exec(text))) return result('newPick', { name: match[1], product: match[2] })
  if (event === 'community.new_drop' && (match = /^Join (.+)'s community drop for '(.+)' at ৳([\d.,]+)!$/.exec(text))) return result('newDrop', { name: match[1], product: match[2], amount: formatMoney(Number(match[3].replaceAll(',', ''))) })
  if (event === 'community.payout_paid' && (match = /^Your withdrawal of ৳([\d.,]+) was recorded as paid\. Reference: (.+)\.$/.exec(text))) return result('payoutPaid', { amount: formatMoney(Number(match[1].replaceAll(',', ''))), reference: match[2] })
  if (event === 'community.payout_rejected' && (match = /^Withdrawal #(.+) was declined\. Its reservation was released; available funds reflect any reversals\.\s*([\s\S]*)$/.exec(text))) return result('payoutRejected', { id: match[1], note: match[2] })
  if (event === 'community.sale_attributed' && (match = /^৳([\d.,]+) is pending\. It becomes available only after payment and delivery; cancellations and refunds remove eligibility\.$/.exec(text))) return result('earningPending', { amount: formatMoney(Number(match[1].replaceAll(',', ''))) })
  if (event === 'community.earnings_released' && (match = /^৳([\d.,]+) from paid and delivered Order #(.+) is available, subject to any recovery balance\.$/.exec(text))) return result('earningReleased', { amount: formatMoney(Number(match[1].replaceAll(',', ''))), id: match[2] })
  if (event === 'community.earnings_reversed' && (match = /^৳([\d.,]+) for Order #(.+) is no longer eligible: ([\s\S]+)\. Any amount already paid is offset against future earnings\.$/.exec(text))) return result('earningReversed', { amount: formatMoney(Number(match[1].replaceAll(',', ''))), id: match[2], note: match[3] })
  return original
}
