import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from '../store'
import { useI18n } from '../lib/useI18n'

export function Toasts(): React.JSX.Element {
  const toasts = useApp((state) => state.toasts)
  const dismissToast = useApp((state) => state.dismissToast)
  const { t } = useI18n()

  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? AlertCircle : Info
        return (
          <div key={toast.id} className={`toast ${toast.kind}`}>
            <Icon size={18} />
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label={t('toast.close')}
            >
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
