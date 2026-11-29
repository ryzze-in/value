import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Coins
} from 'lucide-react'
import { errorText } from '../lib/format'
import { useApp } from '../store'
import { Logo } from './Logo'

type Mode = 'welcome' | 'create' | 'unlock'

function passwordScore(password: string): { score: number; label: string } {
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  const labels = ['Zu kurz', 'Schwach', 'Solide', 'Gut', 'Stark', 'Sehr stark']
  return { score, label: labels[Math.min(score, 5)] ?? '–' }
}

export function AuthScreen(): React.JSX.Element {
  const recent = useApp((state) => state.recent)
  const recentLoading = useApp((state) => state.recentLoading)
  const loadRecent = useApp((state) => state.loadRecent)
  const deleteRecent = useApp((state) => state.deleteRecent)
  const createVault = useApp((state) => state.createVault)
  const unlockVault = useApp((state) => state.unlockVault)
  const startupError = useApp((state) => state.startupError)

  const [mode, setMode] = useState<Mode>('welcome')
  const [path, setPath] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (recent.length === 0) void loadRecent()
  }, [loadRecent, recent.length])

  useEffect(() => {
    if (mode === 'unlock') {
      const timer = setTimeout(() => passwordRef.current?.focus(), 120)
      return () => clearTimeout(timer)
    }
  }, [mode])

  const fileName = useMemo(() => {
    if (!path) return ''
    const parts = path.split(/[\\/]/)
    return parts[parts.length - 1] ?? path
  }, [path])

  const directory = useMemo(() => {
    if (!path) return ''
    return path.replace(/[\\/][^\\/]+$/, '')
  }, [path])

  const strength = passwordScore(password)

  function resetForm(): void {
    setPassword('')
    setConfirm('')
    setShowPassword(false)
    setError(null)
  }

  async function chooseCreate(): Promise<void> {
    setError(null)
    const selected = await window.api.vault.chooseCreatePath()
    if (!selected) return
    setPath(selected)
    resetForm()
    setMode('create')
  }

  async function chooseOpen(): Promise<void> {
    setError(null)
    const selected = await window.api.vault.chooseOpenPath()
    if (!selected) return
    setPath(selected)
    resetForm()
    setMode('unlock')
  }

  async function submit(): Promise<void> {
    setError(null)
    if (!path) {
      setError('Bitte wählen Sie zuerst einen Speicherort.')
      return
    }
    if (password.length < 8) {
      setError('Das Passwort muss mindestens 8 Zeichen lang sein.')
      return
    }
    if (mode === 'create' && password !== confirm) {
      setError('Die Passwörter stimmen nicht überein.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'create') {
        await createVault(path, password)
      } else {
        await unlockVault(path, password)
      }
    } catch (submitError) {
      setError(errorText(submitError))
      setPassword('')
      setTimeout(() => passwordRef.current?.focus(), 50)
    } finally {
      setBusy(false)
    }
  }

  function selectRecent(recentPath: string): void {
    setPath(recentPath)
    resetForm()
    setMode('unlock')
  }

  return (
    <div className="auth">
      <section className="auth-brand">
        <div className="auth-brand-top">
          <Logo size={40} wordmark />
          <span className="auth-version">v0.3</span>
        </div>
        <div className="auth-copy">
          <span className="eyebrow">Privates Edelmetall-Portfolio</span>
          <h1>
            Ihr Vermögen.
            <br />
            <em>Klar im Blick.</em>
          </h1>
          <p>
            Münzen, Barren und Kurse an einem Ort – verschlüsselt, lokal und ohne Cloud-Zwang.
          </p>
        </div>
        <ul className="auth-features">
          <li>
            <span className="feature-icon">
              <ShieldCheck size={17} />
            </span>
            <div>
              <strong>AES-256 verschlüsselt</strong>
              <span>Eine Datei, ein Passwort – einfach synchronisierbar.</span>
            </div>
          </li>
          <li>
            <span className="feature-icon">
              <TrendingUp size={17} />
            </span>
            <div>
              <strong>Wertverlauf & Performance</strong>
              <span>Kaufpreis und Datum erfassen, Entwicklung verfolgen.</span>
            </div>
          </li>
          <li>
            <span className="feature-icon">
              <Coins size={17} />
            </span>
            <div>
              <strong>Gold, Silber, Platin</strong>
              <span>Typische Münzen und Barren, eigene Positionen inklusive.</span>
            </div>
          </li>
        </ul>
        <div className="auth-showcase" aria-hidden="true">
          <div className="showcase-glow" />
          <div className="showcase-bar bar-one" />
          <div className="showcase-bar bar-two" />
          <div className="showcase-bar bar-three" />
          <span className="showcase-label">Au · 999,9</span>
        </div>
        <p className="auth-foot">Keine Cloud. Keine Konten. Nur Ihre Daten.</p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          {mode !== 'welcome' && (
            <button
              type="button"
              className="icon-button auth-back"
              onClick={() => {
                setMode('welcome')
                resetForm()
              }}
              aria-label="Zurück"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <Logo size={30} wordmark className="auth-card-logo" />

          {mode === 'welcome' && (
            <>
              <h2>Willkommen</h2>
              <p className="muted">
                Öffnen Sie ein bestehendes Portfolio oder legen Sie ein neues an.
              </p>
              {(error || startupError) && (
                <div className="inline-alert">
                  <AlertCircle size={16} />
                  <span>{error ?? startupError}</span>
                </div>
              )}
              <div className="auth-actions">
                <button type="button" className="button primary" onClick={() => void chooseCreate()}>
                  <Plus size={17} />
                  Neues Portfolio
                </button>
                <button type="button" className="button secondary" onClick={() => void chooseOpen()}>
                  <FolderOpen size={17} />
                  Datei öffnen
                </button>
              </div>

              {(recent.length > 0 || recentLoading) && (
                <div className="recent-block">
                  <div className="recent-heading">
                    <span>Zuletzt geöffnet</span>
                    {recentLoading && <Loader2 size={14} className="spin" />}
                  </div>
                  <ul className="recent-list">
                    {recent.map((entry) => (
                      <li key={entry.path}>
                        <button
                          type="button"
                          className="recent-item"
                          onClick={() => selectRecent(entry.path)}
                        >
                          <span className="recent-icon">
                            <FileText size={16} />
                          </span>
                          <span className="recent-copy">
                            <strong>{entry.name}</strong>
                            <span>{entry.path.replace(/[\\/][^\\/]+$/, '')}</span>
                          </span>
                          <Clock size={14} className="muted-icon" />
                        </button>
                        <button
                          type="button"
                          className="icon-button subtle"
                          title="Aus Liste entfernen"
                          onClick={(event) => {
                            event.stopPropagation()
                            void deleteRecent(entry.path)
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="auth-hint">
                Die Portfolio-Datei liegt in einem Ordner Ihrer Wahl – z. B. in OneDrive,
                Dropbox oder pCloud.
              </p>
            </>
          )}

          {mode === 'create' && (
            <>
              <h2>Neues Portfolio</h2>
              <p className="muted">
                Vergeben Sie ein Passwort. Es schützt die Datei und kann nicht wiederhergestellt
                werden.
              </p>
              <div className="field">
                <label>Speicherort</label>
                <div className="path-box" title={path}>
                  <FileText size={15} />
                  <div>
                    <strong>{fileName}</strong>
                    <span>{directory}</span>
                  </div>
                  <button
                    type="button"
                    className="icon-button subtle"
                    onClick={() => void chooseCreate()}
                    title="Speicherort ändern"
                  >
                    <FolderOpen size={15} />
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="create-password">Passwort</label>
                <div className="input-with-action">
                  <input
                    id="create-password"
                    ref={passwordRef}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    autoFocus
                    autoComplete="new-password"
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Mindestens 8 Zeichen"
                  />
                  <button
                    type="button"
                    className="input-action"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {password.length > 0 && (
                  <div className={`password-meter score-${strength.score}`}>
                    <span className="meter-track">
                      <span style={{ width: `${Math.max(8, strength.score * 20)}%` }} />
                    </span>
                    <span>{strength.label}</span>
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="create-confirm">Passwort wiederholen</label>
                <input
                  id="create-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirm}
                  autoComplete="new-password"
                  onChange={(event) => setConfirm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void submit()
                  }}
                  placeholder="Passwort erneut eingeben"
                />
              </div>
              <div className="inline-note">
                <ShieldCheck size={15} />
                <span>
                  AES-256-GCM mit scrypt-Schlüsselableitung. Das Passwort wird nirgends
                  gespeichert.
                </span>
              </div>
              {error && (
                <div className="inline-alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="button"
                className="button primary full"
                disabled={busy}
                onClick={() => void submit()}
              >
                {busy ? <Loader2 size={17} className="spin" /> : <Lock size={17} />}
                {busy ? 'Wird angelegt…' : 'Portfolio verschlüsselt anlegen'}
              </button>
            </>
          )}

          {mode === 'unlock' && (
            <>
              <h2>Portfolio entsperren</h2>
              <div className="path-box compact" title={path}>
                <FileText size={15} />
                <div>
                  <strong>{fileName}</strong>
                  <span>{directory}</span>
                </div>
              </div>
              <div className="field">
                <label htmlFor="unlock-password">Passwort</label>
                <div className="input-with-action">
                  <input
                    id="unlock-password"
                    ref={passwordRef}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    autoComplete="current-password"
                    onChange={(event) => setPassword(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void submit()
                    }}
                    placeholder="Passwort eingeben"
                  />
                  <button
                    type="button"
                    className="input-action"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              {error && (
                <div className="inline-alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="button"
                className="button primary full"
                disabled={busy || password.length === 0}
                onClick={() => void submit()}
              >
                {busy ? <Loader2 size={17} className="spin" /> : <Lock size={17} />}
                {busy ? 'Wird entschlüsselt…' : 'Entsperren'}
              </button>
              <div className="auth-secondary-actions">
                <button
                  type="button"
                  className="link-button"
                  onClick={() => void chooseOpen()}
                >
                  Andere Datei öffnen
                </button>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setMode('welcome')
                    resetForm()
                  }}
                >
                  Zurück zur Übersicht
                </button>
              </div>
            </>
          )}

          <div className="auth-card-footer">
            <span>
              <CheckCircle2 size={13} /> Lokal gespeichert
            </span>
            <span>
              <ArrowRight size={13} /> Synchronisation via Dateiordner
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
