import { useLocale } from '@/shared/i18n/LocaleProvider'
import { translateApiError } from '@/shared/i18n/errors'
import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Phone, Lock, User, AtSign, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react'
import logoBanner from '@/assets/addabuybannerlogo.png'
import { Card } from '@/shared/ui/Card'
import { Input } from '@/shared/ui/Input'
import { Button } from '@/shared/ui/Button'
import { Badge } from '@/shared/ui/Badge'
import { useAuth } from '../model/authContext'
import { authApi } from '../api/authApi'

export function AuthScreen({ onSuccess }) {
  const { t, formatMoney, formatNumber, formatDate, locale } = useLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const { login, register } = useAuth()

  const [mode, setMode] = useState('login') // 'login' | 'register' | 'otp'
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  // Login form state
  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register form state
  const [regForm, setRegForm] = useState({
    name: '',
    username: '',
    phone: '',
    password: '',
    email: '',
  })

  // OTP form state
  const [otpPhone, setOtpPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpPurpose, setOtpPurpose] = useState('phone_verification')
  const [otpSuccessMsg, setOtpSuccessMsg] = useState('')
  const readMessage = (value, fallback = 'commerce11.auth.loginFailed') => typeof value === 'string' && value.startsWith('commerce11.') ? t(value) : translateApiError(value, t, fallback)
  const fieldError = (value) => !value ? undefined : typeof value === 'string' && value.startsWith('commerce11.') ? t(value) : translateApiError({ message: String(value), status: 422 }, t)

  const returnLocation = location.state?.from
  const redirectPath = `${returnLocation?.pathname || '/'}${returnLocation?.search || ''}${returnLocation?.hash || ''}`

  const handleFinish = () => {
    if (onSuccess) {
      onSuccess()
    } else {
      navigate(redirectPath, { replace: true })
    }
  }

  // Handle Login Submit
  const handleLoginSubmit = async (e) => {
    e.preventDefault()
    const missing = { ...(!loginPhone.trim() ? { phone: ['commerce11.auth.phoneFirst'] } : {}), ...(!loginPassword ? { password: ['commerce11.auth.passwordRequired'] } : {}) }
    if (Object.keys(missing).length) { setFieldErrors(missing); return }
    setIsLoading(true)
    setErrorMessage('')
    setFieldErrors({})

    try {
      await login(loginPhone, loginPassword)
      handleFinish()
    } catch (err) {
      if (err.validationErrors) {
        setFieldErrors(err.validationErrors)
      } else {
        setErrorMessage(err)
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Handle Register Submit
  const handleRegisterSubmit = async (e) => {
    e.preventDefault()
    const missing = {}
    for (const field of ['name', 'username', 'phone', 'password']) if (!regForm[field].trim()) missing[field] = ['commerce11.auth.required']
    if (Object.keys(missing).length) { setFieldErrors(missing); return }
    setIsLoading(true)
    setErrorMessage('')
    setFieldErrors({})

    try {
      await register(regForm)
      handleFinish()
    } catch (err) {
      if (err.validationErrors) {
        setFieldErrors(err.validationErrors)
      } else {
        setErrorMessage(err)
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Handle Request OTP
  const handleSendOtp = async (phone) => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const res = await authApi.sendOtp({ phone, purpose: 'phone_verification' })
      setOtpPhone(phone)
      setMode('otp')
      setOtpSuccessMsg('commerce11.auth.otpSent')
    } catch (err) {
      setErrorMessage(err)
    } finally {
      setIsLoading(false)
    }
  }

  // Handle Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(otpCode)) { setErrorMessage('commerce11.auth.codeRequired'); return }
    setIsLoading(true)
    setErrorMessage('')
    try {
      await authApi.verifyOtp({
        phone: otpPhone,
        code: otpCode,
        purpose: otpPurpose,
      })
      setOtpSuccessMsg('commerce11.auth.phoneVerified')
      setMode('login')
    } catch (err) {
      setErrorMessage(err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto py-6 px-4">
      {/* Brand Icon & Welcome */}
      <div className="text-center mb-6">
        <div className="flex justify-center mb-3">
          <img src={logoBanner} alt="AddaBuy" className="h-12 w-auto object-contain" />
        </div>
        <p className="text-xs text-soft mt-1 max-w-xs mx-auto">{t('commerce11.auth.tagline')}</p>
      </div>

      <Card className="p-6 shadow-md border-slate-200/90">
        {/* Toggle Mode: Login vs Register */}
        {mode !== 'otp' && (
          <div className="flex bg-slate-100 p-1 rounded-xl mb-6 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setErrorMessage('')
                setFieldErrors({})
              }}
              className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >{t('commerce11.auth.login')}</button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setErrorMessage('')
                setFieldErrors({})
              }}
              className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >{t('commerce11.auth.createAccount')}</button>
          </div>
        )}

        {/* Global Error Banner */}
        {otpSuccessMsg && <p role="status" className="mb-4 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">{t(otpSuccessMsg)}</p>}
        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200/80 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{readMessage(errorMessage, mode === 'register' ? 'commerce11.auth.registerFailed' : mode === 'otp' ? 'commerce11.auth.invalidOtp' : 'commerce11.auth.loginFailed')}</span>
          </div>
        )}

        {/* ─────────────── LOGIN FORM ─────────────── */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
            <div>
              <Input
                label={t('commerce11.auth.mobile')}
                type="tel"
                placeholder={t('commerce11.auth.mobilePlaceholder')}
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                error={fieldError(fieldErrors.phone?.[0])}
                required
              />
              <span className="text-[11px] text-slate-400 mt-1 block">{t('commerce11.auth.phoneHint')}</span>
            </div>

            <div>
              <Input
                label={t('commerce11.auth.password')}
                type="password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                error={fieldError(fieldErrors.password?.[0])}
                required
              />
            </div>

            <Button
              type="submit"
              variant="drop-fire"
              size="lg"
              className="w-full mt-2"
              isLoading={isLoading}
            >
              <span>{t('commerce11.auth.loginSubmit')}</span>
              <ArrowRight size={16} />
            </Button>

            <div className="pt-3 text-center">
              <button
                type="button"
                onClick={() => {
                  if (loginPhone) {
                    handleSendOtp(loginPhone)
                  } else {
                    setErrorMessage('commerce11.auth.phoneFirst')
                  }
                }}
                className="text-xs text-[var(--color-brand)] font-semibold hover:underline"
              >{t('commerce11.auth.otpLogin')}</button>
            </div>
          </form>
        )}

        {/* ─────────────── REGISTER FORM ─────────────── */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3.5">
            <Input
              label={t('commerce11.auth.fullName')}
              placeholder={t('commerce11.auth.namePlaceholder')}
              value={regForm.name}
              onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
              error={fieldError(fieldErrors.name?.[0])}
              required
            />

            <Input
              label={t('commerce11.auth.username')}
              placeholder={t('commerce11.auth.usernamePlaceholder')}
              value={regForm.username}
              onChange={(e) =>
                setRegForm({ ...regForm, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })
              }
              error={fieldError(fieldErrors.username?.[0])}
              required
            />
            <span className="text-[10px] text-slate-400 -mt-2 block">
              {t('commerce11.auth.publicProfile', { username: regForm.username || 'username' })}
            </span>

            <Input
              label={t('commerce11.auth.mobile')}
              type="tel"
              placeholder="017XXXXXXXX"
              value={regForm.phone}
              onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
              error={fieldError(fieldErrors.normalized_phone?.[0] || fieldErrors.phone?.[0])}
              required
            />

            <Input
              label={t('commerce11.auth.password')}
              type="password"
              placeholder={t('commerce11.auth.passwordPlaceholder')}
              value={regForm.password}
              onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
              error={fieldError(fieldErrors.password?.[0])}
              required
            />

            <Input
              label={t('commerce11.auth.email')}
              type="email"
              placeholder="you@mail.com"
              value={regForm.email}
              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
              error={fieldError(fieldErrors.email?.[0])}
            />

            <Button
              type="submit"
              variant="drop-fire"
              size="lg"
              className="w-full mt-2"
              isLoading={isLoading}
            >
              <span>{t('commerce11.auth.createSubmit')}</span>
              <ArrowRight size={16} />
            </Button>
          </form>
        )}

        {/* ─────────────── OTP VERIFICATION FORM ─────────────── */}
        {mode === 'otp' && (
          <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
            <div className="text-center mb-2">
              <Badge variant="unlocked" size="md">
                <CheckCircle2 size={13} />{t('commerce11.auth.codeSent')}</Badge>
              <h3 className="text-sm font-bold text-slate-900 mt-2">{t('commerce11.auth.enterCode')}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('commerce11.auth.sentTo', { phone: otpPhone })}
              </p>
            </div>

            <Input
              label={t('commerce11.auth.otp')}
              placeholder="123456"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              className="text-center font-mono tracking-widest text-lg font-bold"
              required
            />

            <Button
              type="submit"
              variant="drop-fire"
              size="lg"
              className="w-full"
              isLoading={isLoading}
            >{t('commerce11.auth.verifyCode')}</Button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-slate-500 hover:text-slate-900"
              >{t('commerce11.auth.backLogin')}</button>
              <button
                type="button"
                onClick={() => handleSendOtp(otpPhone)}
                className="text-[var(--color-brand)] font-bold hover:underline"
              >{t('commerce11.auth.resend')}</button>
            </div>
          </form>
        )}
      </Card>
    </div>
  )
}
