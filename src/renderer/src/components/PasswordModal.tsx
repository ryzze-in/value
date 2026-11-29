import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck, X } from 'lucide-react'
import { useApp } from '../store'
import { errorText } from '../lib/format'

export function PasswordModal({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}): React.JSX.Element | null {
  const data = useApp((state) => state.data)
  const pushToast = useApp((state) => state.pushToast)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setCurrentPassword('')
    setNewPassword('')
    setConfirm('')
    setShow(false)
    setBusy(false)
    setError(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || !data) return null

  async function submit(): Promise<void> {
    setError(null)
    if (!data) return
    if (newPassword.length < 8) {
      setError('Das neue Passwort muss mindestens 8 Zeichen lang sein.')
      return
    }
    if (newPassword !== confirm) {
      setError('Die neuen Passwörter stimmen nicht überein.')
      return
    }
    if (newPassword === currentPassword) {
      setError('Das neue Passwort muss sich vom aktuellen unterscheiden.')
      return
    }
    setBusy(true)
    try {
      await useApp.getState().saveNow()
      if (useApp.getState().saveState === 'error') {
        throw new Error('Das Portfolio konnte vor der Passwortänderung nicht gespeichert werden.')
      }
      await window.api.vault.changePassword({
        currentPassword,
        newPassword,
        data
      })
      pushToast('Passwort geändert. Die Datei wurde neu verschlüsselt.', 'success')
      onClose()
    } catch (changeError) {
      setError(errorText(changeError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal password-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Passwort ändern"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Schließen">
          <X size={18} />
        </button>
        <div className="modal-heading">
          <span className="modal-icon">
            <KeyRound size={20} />
          </span>
          <div>
            <span className="eyebrow">Sicherheit</span>
            <h2>Passwort ändern</h2>
          </div>
        </div>

        <div className="field">
          <label htmlFor="pw-current">Aktuelles Passwort</label>
          <input
            id="pw-current"
            type={show ? 'text' : 'password'}
            value={currentPassword}
            autoComplete="current-password"
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="pw-new">Neues Passwort</label>
          <div className="input-with-action">
            <input
              id="pw-new"
              type={show ? 'text' : 'password'}
              value={newPassword}
              autoComplete="new-password"
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="Mindestens 8 Zeichen"
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShow((value) => !value)}
              aria-label={show ? 'Passwörter verbergen' : 'Passwörter anzeigen'}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div className="field">
          <label htmlFor="pw-confirm">Neues Passwort wiederholen</label>
          <input
            id="pw-confirm"
            type={show ? 'text' : 'password'}
            value={confirm}
            autoComplete="new-password"
            onChange={(event) => setConfirm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit()
            }}
          />
        </div>

        <div className="inline-note">
          <ShieldCheck size={15} />
          <span>
            Die Datei wird mit einem neuen Salt und Schlüssel neu verschlüsselt. Das alte
            Passwort wird danach nicht mehr akzeptiert.
          </span>
        </div>

        {error && <div className="inline-alert">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="button primary" onClick={() => void submit()} disabled={busy}>
            {busy ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
            Passwort ändern
          </button>
        </div>
      </div>
    </div>
  )
}
