import { useEffect, useState } from 'react'
import { Coins, Info, Loader2, Save, X } from 'lucide-react'
import { catalogItem, type CatalogItem } from '@shared/catalog'
import { hasGoldDeReference } from '@shared/retail'
import {
  CURRENCIES,
  CURRENCY_LABELS,
  ITEM_KINDS,
  METALS,
  TROY_OUNCE_GRAMS,
  type Currency,
  type Holding,
  type ItemKind,
  type Metal,
  type RetailQuote
} from '@shared/types'
import { eurToCurrency, todayKey } from '@shared/valuation'
import { useApp } from '../store'
import { displayMetalPrice } from '../lib/derive'
import { errorText, formatGrams, formatMoney } from '../lib/format'
import { CatalogCombobox } from './CatalogCombobox'

function parseNumber(value: string): number {
  let text = value.trim().replace(/\s/g, '')
  if (!text) return Number.NaN
  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) text = text.replace(/\./g, '').replace(',', '.')
    else text = text.replace(/,/g, '')
  } else if (lastComma >= 0) {
    text = text.replace(',', '.')
  }
  return Number(text)
}

function purityToPercent(purity: number): string {
  return (purity * 100).toFixed(2).replace(/\.?0+$/, '')
}

function initialForm(holding: Holding | undefined, defaultCurrency: Currency): FormState {
  if (!holding) {
    return {
      catalogId: '',
      metal: 'gold',
      kind: 'coin',
      name: '',
      quantity: '1',
      fineWeight: '',
      purity: '99.99',
      premium: '0',
      priceMode: 'melt',
      purchaseEnabled: false,
      purchaseDate: todayKey(),
      purchaseTotal: '',
      purchaseCurrency: defaultCurrency,
      note: ''
    }
  }
  return {
    catalogId: holding.catalogId ?? '',
    metal: holding.metal,
    kind: holding.kind,
    name: holding.name,
    quantity: String(holding.quantity),
    fineWeight: String(holding.fineWeightG),
    purity: purityToPercent(holding.purity),
    premium: String(holding.premiumPct),
    priceMode:
      holding.priceMode ??
      (hasGoldDeReference(holding.catalogId) ? 'ask' : 'melt'),
    purchaseEnabled: Boolean(holding.purchase),
    purchaseDate: holding.purchase?.date ?? todayKey(),
    purchaseTotal: holding.purchase ? String(holding.purchase.total) : '',
    purchaseCurrency: holding.purchase?.currency ?? defaultCurrency,
    note: holding.note ?? ''
  }
}

interface FormState {
  catalogId: string
  metal: Metal
  kind: ItemKind
  name: string
  quantity: string
  fineWeight: string
  purity: string
  premium: string
  priceMode: 'melt' | 'ask' | 'bid'
  purchaseEnabled: boolean
  purchaseDate: string
  purchaseTotal: string
  purchaseCurrency: Currency
  note: string
}

export function HoldingModal({
  open,
  holding,
  onClose
}: {
  open: boolean
  holding?: Holding
  onClose: () => void
}): React.JSX.Element | null {
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const addHolding = useApp((state) => state.addHolding)
  const updateHolding = useApp((state) => state.updateHolding)
  const pushToast = useApp((state) => state.pushToast)
  const currency = data?.settings.currency ?? 'EUR'
  const retailEnabled = data?.settings.retailEnabled ?? true
  const [form, setForm] = useState<FormState>(() => initialForm(holding, currency))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [retailQuote, setRetailQuote] = useState<RetailQuote | undefined>(
    holding?.catalogId ? market.retail[holding.catalogId] : undefined
  )
  const [retailLoading, setRetailLoading] = useState(false)
  const [retailError, setRetailError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      const initial = initialForm(holding, currency)
      if (!retailEnabled) initial.priceMode = 'melt'
      setForm(initial)
      setError(null)
      setSaving(false)
      setRetailQuote(holding?.catalogId ? market.retail[holding.catalogId] : undefined)
      setRetailError(null)
    }
  }, [open, holding, currency])

  useEffect(() => {
    if (!open) return
    const catalogId = form.catalogId
    if (!catalogId) {
      setRetailQuote(undefined)
      setRetailLoading(false)
      setRetailError(null)
      return
    }
    if (!retailEnabled) {
      setRetailQuote(undefined)
      setRetailLoading(false)
      setRetailError('Händlerpreise sind in den Einstellungen deaktiviert.')
      return
    }
    const cached = market.retail[catalogId]
    if (cached) {
      setRetailQuote(cached)
      setRetailLoading(false)
      setRetailError(null)
      return
    }
    if (!hasGoldDeReference(catalogId)) {
      setRetailQuote(undefined)
      setRetailLoading(false)
      setRetailError(null)
      return
    }
    let cancelled = false
    setRetailLoading(true)
    setRetailError(null)
    void window.api.retail
      .quotes({ catalogIds: [catalogId] })
      .then((result) => {
        if (cancelled) return
        const quote = result.quotes[catalogId]
        setRetailQuote(quote)
        if (!quote) {
          setRetailError(
            result.warnings[0]?.message ?? 'Für diesen Artikel ist derzeit kein Händlerpreis verfügbar.'
          )
        }
      })
      .catch((quoteError) => {
        if (!cancelled) {
          setRetailQuote(undefined)
          setRetailError(errorText(quoteError))
        }
      })
      .finally(() => {
        if (!cancelled) setRetailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, form.catalogId, market.retail, retailEnabled])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const selectedCatalog = catalogItem(form.catalogId)
  const price = displayMetalPrice(market.quotes[form.metal], currency, market.fx)
  const quantity = parseNumber(form.quantity)
  const fineWeight = parseNumber(form.fineWeight)
  const premium = parseNumber(form.premium)
  const retailUnit =
    form.priceMode === 'ask'
      ? retailQuote?.ask
      : form.priceMode === 'bid'
        ? retailQuote?.bid
        : undefined
  const retailDisplay =
    retailUnit !== undefined
      ? eurToCurrency(retailUnit, currency, todayKey(), market.fx)
      : undefined
  const meltPreview =
    price && Number.isFinite(quantity) && Number.isFinite(fineWeight) && Number.isFinite(premium)
      ? quantity *
        (fineWeight / TROY_OUNCE_GRAMS) *
        price.perOz *
        (1 + premium / 100)
      : undefined
  const previewValue =
    form.priceMode !== 'melt' && retailDisplay !== undefined && Number.isFinite(quantity)
      ? quantity * retailDisplay
      : meltPreview

  function displayRetail(value: number): number | undefined {
    return eurToCurrency(value, currency, todayKey(), market.fx)
  }

  if (!open) return null

  function update<K extends keyof FormState>(key: K, value: FormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function selectCatalog(entry: CatalogItem | undefined): void {
    if (!entry) {
      setForm((current) => ({ ...current, catalogId: '', priceMode: 'melt' }))
      setRetailQuote(undefined)
      setRetailError(null)
      return
    }
    const retailAvailable = hasGoldDeReference(entry.id)
    setRetailQuote(market.retail[entry.id])
    setRetailError(null)
    setForm((current) => ({
      ...current,
      catalogId: entry.id,
      metal: entry.metal,
      kind: entry.kind,
      name: entry.name,
      fineWeight: String(entry.fineWeightG),
      purity: purityToPercent(entry.purity),
      priceMode: retailAvailable && retailEnabled ? 'ask' : 'melt'
    }))
  }

  function selectMetal(metal: Metal): void {
    const entry = catalogItem(form.catalogId)
    setForm((current) => ({
      ...current,
      metal,
      catalogId: entry && entry.metal === metal ? current.catalogId : '',
      ...(entry && entry.metal !== metal
        ? { name: '', fineWeight: '', kind: 'coin' as const }
        : {})
    }))
  }

  function submit(): void {
    setError(null)
    if (!form.name.trim()) {
      setError('Bitte eine Bezeichnung angeben.')
      return
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Die Anzahl muss größer als 0 sein.')
      return
    }
    if (!Number.isFinite(fineWeight) || fineWeight <= 0) {
      setError('Das Feingewicht pro Stück muss größer als 0 sein.')
      return
    }
    const purity = parseNumber(form.purity) / 100
    if (!Number.isFinite(purity) || purity <= 0 || purity > 1) {
      setError('Der Feingehalt muss zwischen 0 und 100 % liegen.')
      return
    }
    if (!Number.isFinite(premium) || premium < -100 || premium > 1000) {
      setError('Der Aufschlag muss zwischen -100 % und 1000 % liegen.')
      return
    }
    let purchase: Holding['purchase']
    if (form.purchaseEnabled) {
      const total = parseNumber(form.purchaseTotal)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.purchaseDate)) {
        setError('Bitte ein gültiges Kaufdatum angeben.')
        return
      }
      if (!Number.isFinite(total) || total < 0) {
        setError('Bitte einen gültigen Kaufpreis angeben.')
        return
      }
      purchase = {
        date: form.purchaseDate,
        total,
        currency: form.purchaseCurrency
      }
    }

    const next: Holding = {
      id: holding?.id ?? crypto.randomUUID(),
      name: form.name.trim(),
      kind: form.kind,
      metal: form.metal,
      ...(selectedCatalog ? { catalogId: selectedCatalog.id } : {}),
      quantity,
      fineWeightG: fineWeight,
      purity,
      premiumPct: premium,
      priceMode: form.priceMode,
      ...(purchase ? { purchase } : {}),
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
      addedAt:
        holding?.addedAt ??
        (purchase ? `${purchase.date}T12:00:00.000Z` : new Date().toISOString())
    }

    setSaving(true)
    try {
      if (holding) {
        updateHolding(next)
        pushToast('Position aktualisiert.', 'success')
      } else {
        addHolding(next)
        pushToast('Position hinzugefügt.', 'success')
      }
      onClose()
    } catch (saveError) {
      setError(errorText(saveError))
    } finally {
      setSaving(false)
    }
  }

  const totalFine = Number.isFinite(quantity) && Number.isFinite(fineWeight) ? quantity * fineWeight : 0

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal holding-modal"
        role="dialog"
        aria-modal="true"
        aria-label={holding ? 'Position bearbeiten' : 'Position hinzufügen'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Schließen">
          <X size={18} />
        </button>
        <div className="modal-heading">
          <span className="modal-icon">
            <Coins size={20} />
          </span>
          <div>
            <span className="eyebrow">{holding ? 'Bestand anpassen' : 'Neuer Bestand'}</span>
            <h2>{holding ? 'Position bearbeiten' : 'Position hinzufügen'}</h2>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">Artikel</div>
          <div className="form-grid">
            <div className="field span-2">
              <label>Münze oder Barren suchen</label>
              <CatalogCombobox
                value={form.catalogId}
                retail={market.retail}
                retailEnabled={retailEnabled}
                onSelect={selectCatalog}
              />
              <span className="field-hint">
                Autovervollständigung für Münzen und Barren – oder unten eine freie Bezeichnung
                eingeben.
              </span>
            </div>

            <div className="field">
              <label htmlFor="holding-metal">Metall</label>
              <select
                id="holding-metal"
                value={form.metal}
                disabled={Boolean(selectedCatalog)}
                onChange={(event) => selectMetal(event.target.value as Metal)}
              >
                {METALS.map((metal) => (
                  <option key={metal} value={metal}>
                    {metal === 'gold' ? 'Gold' : metal === 'silver' ? 'Silber' : 'Platin'}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="holding-kind">Art</label>
              <select
                id="holding-kind"
                value={form.kind}
                disabled={Boolean(selectedCatalog)}
                onChange={(event) => update('kind', event.target.value as ItemKind)}
              >
                {ITEM_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind === 'coin' ? 'Münze' : 'Barren'}
                  </option>
                ))}
              </select>
            </div>

            <div className="field span-2">
              <label htmlFor="holding-name">Bezeichnung</label>
              <input
                id="holding-name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="z. B. Krügerrand 1 oz"
              />
            </div>

            <div className="field">
              <label htmlFor="holding-quantity">Anzahl</label>
              <input
                id="holding-quantity"
                inputMode="decimal"
                value={form.quantity}
                onChange={(event) => update('quantity', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="holding-weight">Feingewicht pro Stück (g)</label>
              <input
                id="holding-weight"
                inputMode="decimal"
                value={form.fineWeight}
                onChange={(event) => update('fineWeight', event.target.value)}
                placeholder="z. B. 31,1035"
              />
            </div>
            <div className="field">
              <label htmlFor="holding-purity">Feingehalt (%)</label>
              <input
                id="holding-purity"
                inputMode="decimal"
                value={form.purity}
                onChange={(event) => update('purity', event.target.value)}
                placeholder="z. B. 99,99"
              />
            </div>
            <div className="field">
              <label htmlFor="holding-premium">Aufschlag (%)</label>
              <input
                id="holding-premium"
                inputMode="decimal"
                value={form.premium}
                disabled={form.priceMode !== 'melt'}
                onChange={(event) => update('premium', event.target.value)}
                placeholder="0"
              />
              <span className="field-hint">
                {form.priceMode === 'melt'
                  ? 'Für Sammler- oder Händleraufschlag über dem Metallwert.'
                  : 'Wird bei Händlerpreis-Bewertung nicht verwendet.'}
              </span>
            </div>

            <div className="field span-2">
              <label htmlFor="holding-price-mode">Bewertung dieser Position</label>
              <select
                id="holding-price-mode"
                value={form.priceMode}
                onChange={(event) =>
                  update('priceMode', event.target.value as FormState['priceMode'])
                }
              >
                <option value="melt">Metallwert (Spotpreis + Aufschlag)</option>
                <option value="ask" disabled={!retailEnabled || !hasGoldDeReference(form.catalogId)}>
                  Händlerverkaufspreis (GOLD.DE)
                </option>
                <option
                  value="bid"
                  disabled={
                    !retailEnabled ||
                    !hasGoldDeReference(form.catalogId) ||
                    retailQuote?.bid === undefined
                  }
                >
                  Händlerankaufspreis (GOLD.DE)
                </option>
              </select>
              <span className="field-hint">
                {retailLoading ? (
                  <span className="price-loading">
                    <Loader2 size={12} className="spin" /> Händlerpreis wird geladen …
                  </span>
                ) : retailQuote ? (
                  <>
                    GOLD.DE: Verkauf {formatMoney(displayRetail(retailQuote.ask), currency)}
                    {retailQuote.bid !== undefined
                      ? ` · Ankauf ${formatMoney(displayRetail(retailQuote.bid), currency)}`
                      : ' · kein Ankaufspreis verfügbar'}
                    {retailQuote.date ? ` · ${retailQuote.date.split('-').reverse().join('.')}` : ''}
                  </>
                ) : form.catalogId && hasGoldDeReference(form.catalogId) ? (
                  retailError ?? 'Kein Händlerpreis verfügbar – es wird der Metallwert verwendet.'
                ) : (
                  'Für freie Positionen steht nur der Metallwert zur Verfügung.'
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="preview-strip">
          <div>
            <span>Feingewicht gesamt</span>
            <strong>{formatGrams(totalFine)}</strong>
          </div>
          <div>
            <span>
              {form.priceMode === 'melt' || retailDisplay === undefined
                ? 'Aktueller Metallwert'
                : form.priceMode === 'bid'
                  ? 'Händlerankaufswert'
                  : 'Händlerverkaufswert'}
            </span>
            <strong>{formatMoney(previewValue, currency)}</strong>
          </div>
          <div className="preview-note">
            <Info size={13} />
            <span>
              {form.priceMode === 'melt'
                ? 'Kurse inkl. gewähltem Aufschlag'
                : retailDisplay === undefined
                  ? 'Händlerpreis nicht verfügbar – Metallwert'
                  : 'Aktueller GOLD.DE-Händlerpreis'}
            </span>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title-row">
            <div>
              <div className="form-section-title">Kaufdaten</div>
              <p className="form-section-note">
                Optional – damit werden Einstand, Gewinn und Wertverlauf berechnet.
              </p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={form.purchaseEnabled}
                onChange={(event) => update('purchaseEnabled', event.target.checked)}
              />
              <span />
            </label>
          </div>

          {form.purchaseEnabled && (
            <div className="form-grid purchase-grid">
              <div className="field">
                <label htmlFor="holding-purchase-date">Kaufdatum</label>
                <input
                  id="holding-purchase-date"
                  type="date"
                  value={form.purchaseDate}
                  max={todayKey()}
                  onChange={(event) => update('purchaseDate', event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="holding-purchase-total">Kaufpreis gesamt</label>
                <input
                  id="holding-purchase-total"
                  inputMode="decimal"
                  value={form.purchaseTotal}
                  onChange={(event) => update('purchaseTotal', event.target.value)}
                  placeholder="0,00"
                />
              </div>
              <div className="field">
                <label htmlFor="holding-purchase-currency">Währung</label>
                <select
                  id="holding-purchase-currency"
                  value={form.purchaseCurrency}
                  onChange={(event) => update('purchaseCurrency', event.target.value as Currency)}
                >
                  {CURRENCIES.map((entry) => (
                    <option key={entry} value={entry}>
                      {CURRENCY_LABELS[entry]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="holding-note">Notiz (optional)</label>
          <input
            id="holding-note"
            value={form.note}
            onChange={(event) => update('note', event.target.value)}
            placeholder="Händler, Seriennummer, Zustand …"
          />
        </div>

        {error && <div className="inline-alert">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="button primary" onClick={submit} disabled={saving}>
            {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            {holding ? 'Änderungen speichern' : 'Position hinzufügen'}
          </button>
        </div>
      </div>
    </div>
  )
}
