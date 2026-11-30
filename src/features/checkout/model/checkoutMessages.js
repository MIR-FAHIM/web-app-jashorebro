/** Translate presentation without changing the cart validation result or rules. */
export function localizeCartIssue(message, t) {
  if (!message) return ''
  const keys = {
    'A Price Drop item is missing its campaign details. Remove it, then open the Drop and add it again.': 'commerce11.cart.issueMissing',
    'Check out Price Drop items separately from normal products. Remove one group of items from this cart to continue.': 'commerce11.cart.issueMixed',
    'Each checkout can contain one Price Drop. Keep the items from one campaign and remove the others to continue.': 'commerce11.cart.issueMultiple',
  }
  return t(keys[message] || 'commerce11.cart.issueFallback')
}

export function addressLabel(label, t) {
  const value = label || 'Home'
  return ['Home', 'Office', 'Other'].includes(value) ? t(`commerce11.addressLabel.${value}`) : value
}
