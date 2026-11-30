import { useState } from 'react'
import { AlertCircle, Flag, Check, ShieldAlert } from 'lucide-react'
import { Dialog } from '@/shared/ui/Dialog'
import { Button } from '@/shared/ui/Button'
import { commentApi } from '../../api/commentApi'
import { useLocale } from '@/shared/i18n/LocaleProvider'
import { translateApiError } from '@/shared/i18n/errors'

const REASONS = ['spam', 'abuse', 'misleading', 'off_topic', 'other'].map((id) => ({ id }))

export function ReportCommentModal({ isOpen, onClose, comment, onReported }) {
  const { t } = useLocale()
  const [selectedReason, setSelectedReason] = useState('spam')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [isSuccess, setIsSuccess] = useState(false)

  if (!comment) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')

    try {
      await commentApi.reportComment(comment.id, {
        reason: selectedReason,
        description: description.trim(),
      })
      setIsSuccess(true)
      onReported?.()
      setTimeout(() => {
        setIsSuccess(false)
        setDescription('')
        onClose()
      }, 1500)
    } catch (err) {
      setError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setError('')
    setIsSuccess(false)
    setDescription('')
    onClose()
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title={t('products11.reportTitle')}
      closeLabel={t('products11.closeDialog')}
      description={t('products11.reportDescription')}
      className="max-w-md"
    >
      {isSuccess ? (
        <div className="py-8 text-center space-y-3">
          <div className="size-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
            <Check size={24} />
          </div>
          <h4 className="font-bold text-white text-sm">{t('products11.reportThanks')}</h4>
          <p className="text-xs text-slate-400">
            {t('products11.reportReview')}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/80 border border-red-500/40 text-red-200 flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0 text-red-400" />
              <span>{translateApiError(error, t, 'products11.reportError')}</span>
            </div>
          )}

          {/* Comment Preview Quote */}
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            <p className="text-[11px] font-bold text-slate-400 mb-1">{t('products11.reportPreview', { name: comment.user?.username || '' })}</p>
            <p className="italic text-slate-300 line-clamp-2">"{comment.content}"</p>
          </div>

          {/* Reason Selection */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-200">{t('products11.selectReason')}</label>
            <div className="space-y-1.5">
              {REASONS.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    selectedReason === r.id
                      ? 'bg-orange-500/10 border-orange-500/40 text-white'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <input
                    type="radio"
                    name="reportReason"
                    value={r.id}
                    checked={selectedReason === r.id}
                    onChange={(e) => setSelectedReason(e.target.value)}
                    className="mt-0.5 text-orange-500 focus:ring-0"
                  />
                  <div>
                    <p className="font-semibold text-xs text-slate-200">{t(`products11.report.${r.id}`)}</p>
                    <p className="text-[11px] text-slate-500">{t(`products11.reportDesc.${r.id}`)}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Optional Details */}
          <div>
            <label className="block font-bold text-slate-300 mb-1">{t('products11.reportDetails')}</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('products11.reportPlaceholder')}
              aria-label={t('products11.reportDetails')}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:border-orange-500 resize-none text-xs"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClose}
              disabled={isSubmitting}
              className="text-slate-400 hover:text-white"
            >
              {t('products11.cancel')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5"
            >
              <Flag size={14} />
              <span>{t(isSubmitting ? 'products11.submitting' : 'products11.submitReport')}</span>
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
