import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Database, FlaskConical, Loader2, Save, X, XCircle } from 'lucide-react'
import { ADAPTERS, adapterDefaultOptions, getAdapter } from '@shared/sources/adapters'
import { metalListFromOption } from '@shared/sources/utils'
import type { SourceConfig, SourceTestResult } from '@shared/types'
import { errorText, formatDate, formatNumber } from '../lib/format'
import { useI18n, type TranslateFn } from '../lib/useI18n'

function tr(t: TranslateFn, key: string, fallback: string | undefined): string {
  const value = t(key)
  return value === key ? (fallback ?? '') : value
}

function optionSuffix(fieldKey: string, value: string): string | undefined {
  const maps: Record<string, Record<string, string>> = {
    dateFormat: {
      auto: 'auto',
      iso: 'iso',
      unix: 'unix',
      'unix-ms': 'unixMs',
      'dd.mm.yyyy': 'dmy',
      'mm/dd/yyyy': 'mdy'
    },
    unit: { oz: 'oz', g: 'g', kg: 'kg' },
    delimiter: { ',': 'comma', ';': 'semicolon', tab: 'tab', '|': 'pipe' },
    hasHeader: { true: 'yes', false: 'no' }
  }
  return maps[fieldKey]?.[value]
}

export function SourceModal({
  open,
  source,
  nextPriority,
  onClose,
  onSave
}: {
  open: boolean
  source?: SourceConfig
  nextPriority: number
  onClose: () => void
  onSave: (source: SourceConfig) => void
}): React.JSX.Element | null {
  const { t } = useI18n()
  const adapterName = (id: SourceConfig['adapter']): string =>
    tr(t, `adapter.${id}.name`, ADAPTERS.find((entry) => entry.id === id)?.name)
  const [adapterId, setAdapterId] = useState<SourceConfig['adapter']>(
    source?.adapter ?? 'generic-json'
  )
  const [name, setName] = useState(source?.name ?? '')
  const [options, setOptions] = useState<Record<string, string>>(
    source?.options ?? adapterDefaultOptions('generic-json')
  )
  const [enabled, setEnabled] = useState(source?.enabled ?? true)
  const [error, setError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<SourceTestResult | null>(null)

  useEffect(() => {
    if (!open) return
    const initialAdapter = source?.adapter ?? 'generic-json'
    setAdapterId(initialAdapter)
    setName(source?.name ?? '')
    setOptions(source?.options ?? adapterDefaultOptions(initialAdapter))
    setEnabled(source?.enabled ?? true)
    setError(null)
    setTesting(false)
    setTestResult(null)
  }, [open, source])

  const adapter = useMemo(() => getAdapter(adapterId), [adapterId])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  function changeAdapter(nextId: SourceConfig['adapter']): void {
    const next = getAdapter(nextId)
    setAdapterId(nextId)
    setOptions(adapterDefaultOptions(nextId))
    setName((current) => {
      const previous = ADAPTERS.find((entry) => adapterName(entry.id) === current)
      if (!current || previous) return adapterName(nextId)
      return current
    })
    setTestResult(null)
    setError(null)
  }

  function buildSource(): SourceConfig {
    return {
      id:
        source?.id ??
        `${adapterId}-${(crypto.randomUUID?.() ?? String(Date.now())).slice(0, 8)}`,
      name: name.trim() || adapterName(adapterId),
      adapter: adapterId,
      enabled,
      priority: source?.priority ?? nextPriority,
      options
    }
  }

  async function test(): Promise<void> {
    setError(null)
    setTestResult(null)
    setTesting(true)
    try {
      const candidate = buildSource()
      const allowed = metalListFromOption(candidate.options.metals)
      const metal =
        adapter.metals.find((entry) => !allowed || allowed.includes(entry)) ??
        adapter.metals[0] ??
        'gold'
      const result = await window.api.sources.test({ source: candidate, metal })
      setTestResult(result)
    } catch (testError) {
      setTestResult({
        ok: false,
        message: testError instanceof Error ? errorText(testError) : String(testError)
      })
    } finally {
      setTesting(false)
    }
  }

  function submit(): void {
    setError(null)
    if (!name.trim()) {
      setError(t('source.errorName'))
      return
    }
    if (
      (adapterId === 'generic-json' || adapterId === 'generic-csv') &&
      !options.currentUrl?.trim() &&
      !options.historyUrl?.trim()
    ) {
      setError(t('source.errorNoUrl'))
      return
    }
    onSave(buildSource())
  }

  function fieldLabel(fieldKey: string): string {
    if (fieldKey.startsWith('symbol')) {
      const suffix = adapterId === 'stooq' ? 'Stooq' : ''
      return tr(t, `sourceField.${fieldKey}${suffix}`, fieldKey)
    }
    return tr(t, `sourceField.${fieldKey}.label`, fieldKey)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal source-modal"
        role="dialog"
        aria-modal="true"
        aria-label={source ? t('source.editTitle') : t('source.addTitle')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label={t('common.close')}
        >
          <X size={18} />
        </button>
        <div className="modal-heading">
          <span className="modal-icon">
            <Database size={20} />
          </span>
          <div>
            <span className="eyebrow">{t('settings.sourcesTitle')}</span>
            <h2>{source ? t('source.editTitle') : t('source.addTitle')}</h2>
          </div>
        </div>

        <div className="form-grid">
          <div className="field span-2">
            <label htmlFor="source-adapter">{t('source.type')}</label>
            <select
              id="source-adapter"
              value={adapterId}
              disabled={Boolean(source)}
              onChange={(event) => changeAdapter(event.target.value as SourceConfig['adapter'])}
            >
              {ADAPTERS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {adapterName(entry.id)}
                </option>
              ))}
            </select>
            <span className="field-hint">
              {tr(t, `adapter.${adapterId}.description`, adapter.description)}
            </span>
          </div>

          <div className="field span-2">
            <label htmlFor="source-name">{t('source.displayName')}</label>
            <input
              id="source-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={adapterName(adapterId)}
            />
          </div>
        </div>

        <div className="source-fields">
          {adapter.fields.length === 0 ? (
            <p className="muted small">{t('source.noConfig')}</p>
          ) : (
            adapter.fields.map((field) => {
              const value = options[field.key] ?? ''
              const label = fieldLabel(field.key)
              const help = tr(t, `sourceField.${field.key}.help`, field.help)
              const placeholder = tr(
                t,
                `sourceField.${field.key}.placeholder`,
                field.placeholder
              )
              return (
                <div className="field" key={field.key}>
                  <label htmlFor={`source-${field.key}`}>{label}</label>
                  {field.type === 'textarea' ? (
                    <textarea
                      id={`source-${field.key}`}
                      rows={3}
                      value={value}
                      placeholder={placeholder}
                      onChange={(event) =>
                        setOptions((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                    />
                  ) : field.type === 'select' ? (
                    <select
                      id={`source-${field.key}`}
                      value={value || field.options?.[0]?.value || ''}
                      onChange={(event) =>
                        setOptions((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                    >
                      {field.options?.map((option) => {
                        const suffix = optionSuffix(field.key, option.value)
                        const translated = suffix
                          ? tr(t, `sourceField.${field.key}.${suffix}`, option.label)
                          : option.label
                        return (
                          <option key={option.value} value={option.value}>
                            {translated}
                          </option>
                        )
                      })}
                    </select>
                  ) : (
                    <input
                      id={`source-${field.key}`}
                      value={value}
                      placeholder={placeholder}
                      onChange={(event) =>
                        setOptions((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                    />
                  )}
                  {help && <span className="field-hint">{help}</span>}
                </div>
              )
            })
          )}
        </div>

        <div className="source-test-row">
          <button
            type="button"
            className="button secondary small"
            onClick={() => void test()}
            disabled={testing}
          >
            {testing ? <Loader2 size={15} className="spin" /> : <FlaskConical size={15} />}
            {t('source.test')}
          </button>
          <label className="switch-label">
            <span className="switch">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
              />
              <span />
            </span>
            {t('common.active')}
          </label>
        </div>

        {testResult && (
          <div className={`source-test-result ${testResult.ok ? 'ok' : 'fail'}`}>
            {testResult.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
            <div>
              <strong>{testResult.ok ? t('source.testOk') : t('source.testFail')}</strong>
              {!testResult.ok && <span>{testResult.message}</span>}
              {testResult.priceUsdOz !== undefined && (
                <span>
                  {t('source.testPrice', {
                    price: formatNumber(testResult.priceUsdOz, 2),
                    date: testResult.date ? formatDate(testResult.date) : ''
                  })}
                </span>
              )}
            </div>
          </div>
        )}

        {error && <div className="inline-alert">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="button primary" onClick={submit}>
            <Save size={16} />
            {source ? t('holding.saveChanges') : t('settings.addSource')}
          </button>
        </div>
      </div>
    </div>
  )
}
