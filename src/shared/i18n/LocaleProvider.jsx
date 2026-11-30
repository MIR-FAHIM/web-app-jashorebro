import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import en from './locales/en'
import bn from './locales/bn'
import commonEn from './locales/common11.en'
import commonBn from './locales/common11.bn'
import commerceEn from './locales/commerce11.en'
import commerceBn from './locales/commerce11.bn'
import productsEn from './locales/products11.en'
import productsBn from './locales/products11.bn'
import accountsEn from './locales/accounts11.en'
import accountsBn from './locales/accounts11.bn'

export const LOCALE_STORAGE_KEY = 'jb_locale_v1'
export const DEFAULT_LOCALE = 'en'
export const SUPPORTED_LOCALES = [{ code: 'bn', name: 'বাংলা' }, { code: 'en', name: 'English' }]
const resources = {
  bn: { ...bn, ...commonBn, ...commerceBn, ...productsBn, ...accountsBn },
  en: { ...en, ...commonEn, ...commerceEn, ...productsEn, ...accountsEn },
}
const LocaleContext = createContext(null)
const validLocale = (value) => Object.hasOwn(resources, value)

function readLocale() {
  try {
    const value = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (validLocale(value)) return value
  } catch { /* Keep the current choice in memory if browser storage is unavailable. */ }
  return DEFAULT_LOCALE
}

export function LocaleProvider({ children, fixedLocale }) {
  const [locale, updateLocale] = useState(readLocale)
  const activeLocale = validLocale(fixedLocale) ? fixedLocale : locale
  const [storageAvailable, setStorageAvailable] = useState(() => {
    try { localStorage.getItem(LOCALE_STORAGE_KEY); return true } catch { return false }
  })
  const setLocale = useCallback((next) => {
    if (validLocale(fixedLocale)) return
    if (!validLocale(next)) return
    updateLocale(next)
    try { localStorage.setItem(LOCALE_STORAGE_KEY, next); setStorageAvailable(true) } catch { setStorageAvailable(false) }
  }, [fixedLocale])
  useEffect(() => {
    const sync = (event) => {
      if (event.key === LOCALE_STORAGE_KEY || event.key === null) updateLocale(readLocale())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const value = useMemo(() => {
    const intlLocale = activeLocale === 'bn' ? 'bn-BD' : 'en-BD'
    const formatNumber = (number, options = {}) => number == null || !Number.isFinite(Number(number)) ? '—' : new Intl.NumberFormat(intlLocale, options).format(Number(number))
    const pluralRules = new Intl.PluralRules(intlLocale)
    const t = (key, values = {}) => {
      const pluralKey = typeof values.count === 'number' ? `${key}_${pluralRules.select(values.count)}` : key
      const message = resources[activeLocale][pluralKey] ?? resources[activeLocale][key] ?? resources.en[pluralKey] ?? resources.en[key] ?? key
      return message.replace(/\{(\w+)\}/g, (match, name) => {
        const item = values[name]
        return item == null ? match : typeof item === 'number' ? formatNumber(item) : String(item)
      })
    }
    const formatMoney = (amount) => formatNumber(amount, { style: 'currency', currency: 'BDT', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 2 })
    const formatDate = (date, options = {}) => {
      if (!date) return ''
      const parsed = new Date(date)
      if (!Number.isFinite(parsed.getTime())) return ''
      return new Intl.DateTimeFormat(intlLocale, { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', ...options }).format(parsed)
    }
    const formatRelativeTime = (date) => {
      const timestamp = new Date(date).getTime()
      if (!Number.isFinite(timestamp)) return ''
      const seconds = Math.round((timestamp - Date.now()) / 1000)
      if (Math.abs(seconds) < 60) return t('common.justNow')
      const relative = new Intl.RelativeTimeFormat(intlLocale, { numeric: 'auto' })
      if (Math.abs(seconds) < 3600) return relative.format(Math.round(seconds / 60), 'minute')
      if (Math.abs(seconds) < 86400) return relative.format(Math.round(seconds / 3600), 'hour')
      if (Math.abs(seconds) < 604800) return relative.format(Math.round(seconds / 86400), 'day')
      return formatDate(date)
    }
    return { locale: activeLocale, setLocale, t, formatNumber, formatMoney, formatDate, formatRelativeTime, storageAvailable }
  }, [activeLocale, setLocale, storageAvailable])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

/** A fixed presentation locale never changes the saved customer preference. */
export function LocaleScope({ locale, children }) {
  return <LocaleProvider fixedLocale={locale}>{children}</LocaleProvider>
}

export function useLocale() {
  const value = useContext(LocaleContext)
  if (!value) throw new Error('useLocale must be used within LocaleProvider')
  return value
}
