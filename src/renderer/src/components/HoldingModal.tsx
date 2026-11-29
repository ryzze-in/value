import { useEffect, useMemo, useState } from 'react'
import { Banknote, Coins, Info, Loader2, Save, ShoppingCart, X } from 'lucide-react'
import { catalogItem, type CatalogItem } from '@shared/catalog'
import { groupHoldings } from '@shared/holdings'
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
  type RetailQuote,
  type SaleRecord
} from '@shared/types'
import { eurToCurrency, todayKey } from '@shared/valuation'
import { useApp } from '../store'
import { displayMetalPrice } from '../lib/derive'
import { errorText, formatGrams, formatMoney, formatNumber, formatPercent } from '../lib/format'
import { CatalogCombobox } from './CatalogCombobox'
import { MetalBadge } from './MetalBadge'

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
      holding.priceMode ?? (hasGoldDeReference(holding.catalogId) ? 'ask' : 'melt'),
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
  const sellHolding = useApp((state) => state.sellHolding)
  const pushToast = useApp((state) => state.pushToast)
  const currency = data?.settings.currency ?? 'EUR'
  const retailEnabled = data?.settings.retailEnabled ?? true
  const [form, setForm] = useState<FormState>(() => initialForm(holding, currency))
  const [transaction, setTransaction] = useState<'buy' | 'sell'>('buy')
  const [saleGroupKey, setSaleGroupKey] = useState('')
  const [saleQuantity, setSaleQuantity] = useState('1')
  const [saleDate, setSaleDate] = useState(todayKey())
  const [saleCurrency, setSaleCurrency] = useState<Currency>(currency)
  const [saleTotal, setSaleTotal] = useState('')
  const [saleTotalTouched, setSaleTotalTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [retailQuote, setRetailQuote] = useState<RetailQuote | undefined>(
    holding?.catalogId ? market.retail[holding.catalogId] : undefined
  )
  const [retailLoading, setRetailLoading] = useState(false)
  const [retailError, setRetailError] = useState<string | null>(null)

  const groups = useMemo(() => groupHoldings(data?.holdings ?? []), [data?.holdings])
  const saleGroup = useMemo(
    () => groups.find((group) => group.key === saleGroupKey),
    [groups, saleGroupKey]
  )

  useEffect(() => {
    if (open) {
      const initial = initialForm(holding, currency)
      if (!retailEnabled) initial.priceMode = 'melt'
      setForm(initial)
      setTransaction('buy')
      setSaleGroupKey('')
      setSaleQuantity('1')
      setSaleDate(todayKey())
      setSaleCurrency(currency)
      setSaleTotal('')
      setSaleTotalTouched(false)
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

  const saleQuantityNumber = parseNumber(saleQuantity)
  const saleSpot = saleGroup
    ? displayMetalPrice(market.quotes[saleGroup.metal], currency, market.fx)
    : undefined
  const saleBasisUnit = saleGroup
    ? form.priceMode === 'melt'
      ? saleSpot
        ? (saleGroup.fineWeightG / TROY_OUNCE_GRAMS) * saleSpot.perOz
        : undefined
      : form.priceMode === 'bid'
        ? retailQuote?.bid !== undefined
          ? eurToCurrency(retailQuote.bid, currency, todayKey(), market.fx)
          : undefined
        : retailQuote?.ask !== undefined
          ? eurToCurrency(retailQuote.ask, currency, todayKey(), market.fx)
          : undefined
    : undefined
  const saleCalculatedTotal =
    saleBasisUnit !== undefined && Number.isFinite(saleQuantityNumber) && saleQuantityNumber > 0
      ? saleBasisUnit * saleQuantityNumber
      : undefined
  const saleTotalNumber = parseNumber(saleTotal)
  const salePreviewTotal = Number.isFinite(saleTotalNumber) ? saleTotalNumber : saleCalculatedTotal
  const saleRemaining =
    saleGroup && Number.isFinite(saleQuantityNumber)
      ? saleGroup.quantity - saleQuantityNumber
      : undefined
  const saleStockError =
    saleGroup !== undefined &&
    Number.isFinite(saleQuantityNumber) &&
    saleQuantityNumber > saleGroup.quantity + 1e-9

  useEffect(() => {
    if (transaction !== 'sell' || saleTotalTouched) return
    if (saleCalculatedTotal !== undefined) {
      setSaleTotal(saleCalculatedTotal.toFixed(2).replace('.', ','))
    } else {
      setSaleTotal('')
    }
  }, [transaction, saleCalculatedTotal, saleTotalTouched])

  useEffect(() => {
    if (transaction !== 'sell' || retailLoading || !retailQuote) return
    if (form.priceMode === 'bid' && retailQuote.bid === undefined) {
      setForm((current) => ({ ...current, priceMode: 'melt' }))
    }
  }, [transaction, retailLoading, retailQuote, form.priceMode])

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

  function selectSaleGroup(key: string): void {
    const group = groups.find((entry) => entry.key === key)
    setSaleGroupKey(key)
    setSaleQuantity('1')
    setSaleTotal('')
    setSaleTotalTouched(false)
    setSaleDate(todayKey())
    setSaleCurrency(currency)
    setRetailQuote(group?.catalogId ? market.retail[group.catalogId] : undefined)
    setRetailError(null)
    if (group) {
      const retailAvailable =
        retailEnabled && hasGoldDeReference(group.catalogId)
      setForm((current) => ({
        ...current,
        catalogId: group.catalogId ?? '',
        metal: group.metal,
        kind: group.kind,
        name: group.name,
        fineWeight: String(group.fineWeightG),
        purity: purityToPercent(group.purity),
        priceMode: retailAvailable ? 'bid' : 'melt'
      }))
    } else {
      setForm((current) => ({ ...current, catalogId: '' }))
    }
  }

  function changeTransaction(next: 'buy' | 'sell'): void {
    if (holding) return
    setError(null)
    setTransaction(next)
    if (next === 'buy') {
      setForm((current) => ({
        ...current,
        priceMode:
          retailEnabled && hasGoldDeReference(current.catalogId) ? 'ask' : 'melt'
      }))
      return
    }
    setSaleQuantity('1')
    setSaleDate(todayKey())
    setSaleCurrency(currency)
    setSaleTotal('')
    setSaleTotalTouched(false)
    if (groups.length === 1 && groups[0]) {
      selectSaleGroup(groups[0].key)
    } else {
      setSaleGroupKey('')
      setForm((current) => ({ ...current, catalogId: '', priceMode: 'bid' }))
      setRetailQuote(undefined)
      setRetailError(null)
    }
  }

  function submitSale(): void {
    if (!saleGroup) {
      setError('Bitte eine vorhandene Position auswählen.')
      return
    }
    if (!Number.isFinite(saleQuantityNumber) || saleQuantityNumber <= 0) {
      setError('Die Verkaufsmenge muss größer als 0 sein.')
      return
    }
    if (saleQuantityNumber > saleGroup.quantity + 1e-9) {
      setError(
        `Es sind nur ${formatNumber(saleGroup.quantity, 4)} Stück vorhanden – es können nicht ${formatNumber(saleQuantityNumber, 4)} verkauft werden.`
      )
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate) || saleDate > todayKey()) {
      setError('Bitte ein gültiges Verkaufsdatum angeben.')
      return
    }
    if (!Number.isFinite(saleTotalNumber) || saleTotalNumber < 0) {
      setError('Bitte einen gültigen Verkaufserlös angeben.')
      return
    }

    const sale: SaleRecord = {
      id: crypto.randomUUID(),
      date: saleDate,
      name: saleGroup.name,
      kind: saleGroup.kind,
      metal: saleGroup.metal,
      ...(saleGroup.catalogId ? { catalogId: saleGroup.catalogId } : {}),
      quantity: saleQuantityNumber,
      fineWeightG: saleGroup.fineWeightG,
      proceeds: saleTotalNumber,
      currency: saleCurrency,
      priceMode: form.priceMode,
      createdAt: new Date().toISOString()
    }

    setSaving(true)
    try {
      sellHolding(saleGroup.key, saleQuantityNumber, sale)
      pushToast(
        `Verkauf erfasst: ${formatNumber(saleQuantityNumber, 4)} × ${saleGroup.name}.`,
        'success'
      )
      onClose()
    } catch (saleError) {
      setError(errorText(saleError))
    } finally {
      setSaving(false)
    }
  }

  function submitBuy(): void {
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

  function submit(): void {
    setError(null)
    if (transaction === 'sell') submitSale()
    else submitBuy()
  }

  const totalFine =
    Number.isFinite(quantity) && Number.isFinite(fineWeight) ? quantity * fineWeight : 0
  const saleFineTotal =
    saleGroup && Number.isFinite(saleQuantityNumber)
      ? saleQuantityNumber * saleGroup.fineWeightG
      : undefined

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal holding-modal"
        role="dialog"
        aria-modal="true"
        aria-label={holding ? 'Position bearbeiten' : 'Position erfassen'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Schließen">
          <X size={18} />
        </button>
        <div className="modal-heading">
          <span className="modal-icon">
            {transaction === 'sell' && !holding ? <Banknote size={20} /> : <Coins size={20} />}
          </span>
          <div>
            <span className="eyebrow">
              {holding
                ? 'Bestand anpassen'
                : transaction === 'sell'
                  ? 'Bestand reduzieren'
                  : 'Neuer Bestand'}
            </span>
            <h2>
              {holding
                ? 'Position bearbeiten'
                : transaction === 'sell'
                  ? 'Verkauf erfassen'
                  : 'Position hinzufügen'}
            </h2>
          </div>
        </div>

        {!holding && (
          <div className="transaction-toggle">
            <div className="segmented full" role="group" aria-label="Kauf oder Verkauf">
              <button
                type="button"
                className={transaction === 'buy' ? 'active' : ''}
                onClick={() => changeTransaction('buy')}
              >
                <ShoppingCart size={15} />
                Kauf
              </button>
              <button
                type="button"
                className={transaction === 'sell' ? 'active' : ''}
                onClick={() => changeTransaction('sell')}
                disabled={groups.length === 0}
                title={
                  groups.length === 0
                    ? 'Noch keine Position vorhanden, aus der verkauft werden kann.'
                    : undefined
                }
              >
                <Banknote size={15} />
                Verkauf
              </button>
            </div>
            <span className="transaction-hint">
              {transaction === 'sell'
                ? 'Verkauf reduziert den bestehenden Bestand.'
                : 'Kauf legt eine neue Position an.'}
            </span>
          </div>
        )}

        {transaction === 'buy' || holding ? (
          <>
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
                    Autovervollständigung für Münzen und Barren – oder unten eine freie
                    Bezeichnung eingeben.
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
                    <option
                      value="ask"
                      disabled={!retailEnabled || !hasGoldDeReference(form.catalogId)}
                    >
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
                        {retailQuote.date
                          ? ` · ${retailQuote.date.split('-').reverse().join('.')}`
                          : ''}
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
                      onChange={(event) =>
                        update('purchaseCurrency', event.target.value as Currency)
                      }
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
          </>
        ) : (
          <>
            <div className="form-section">
              <div className="form-section-title">Verkaufsposition</div>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="sale-position">Position auswählen</label>
                  <select
                    id="sale-position"
                    value={saleGroupKey}
                    onChange={(event) => selectSaleGroup(event.target.value)}
                  >
                    <option value="">Bitte Position wählen …</option>
                    {groups.map((group) => (
                      <option key={group.key} value={group.key}>
                        {group.name} · {formatNumber(group.quantity, 4)} Stk. ·{' '}
                        {formatGrams(group.fineWeightTotal)}
                      </option>
                    ))}
                  </select>
                </div>

                {saleGroup && (
                  <div className="selected-position span-2">
                    <MetalBadge metal={saleGroup.metal} size={34} />
                    <div>
                      <strong>{saleGroup.name}</strong>
                      <span>
                        {saleGroup.kind === 'coin' ? 'Münze' : 'Barren'} ·{' '}
                        {formatPercent(saleGroup.purity * 100, { digits: 2 })} ·{' '}
                        {formatGrams(saleGroup.fineWeightG)} fein je Stück
                      </span>
                    </div>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="sale-quantity">Menge</label>
                  <span className={`stock-hint ${saleStockError ? 'negative' : ''}`}>
                    {saleGroup
                      ? `Aktueller Bestand: ${formatNumber(saleGroup.quantity, 4)} Stück · ${formatGrams(saleGroup.fineWeightTotal)} fein`
                      : 'Aktueller Bestand: –'}
                  </span>
                  <input
                    id="sale-quantity"
                    inputMode="decimal"
                    value={saleQuantity}
                    onChange={(event) => setSaleQuantity(event.target.value)}
                  />
                  {saleStockError && saleGroup && (
                    <span className="field-hint negative">
                      Nur {formatNumber(saleGroup.quantity, 4)} Stück im Bestand verfügbar.
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="sale-price-mode">Preisbasis Verkauf</label>
                  <select
                    id="sale-price-mode"
                    value={form.priceMode}
                    onChange={(event) => {
                      update('priceMode', event.target.value as FormState['priceMode'])
                      setSaleTotalTouched(false)
                    }}
                  >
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
                    <option
                      value="ask"
                      disabled={!retailEnabled || !hasGoldDeReference(form.catalogId)}
                    >
                      Händlerverkaufspreis (GOLD.DE)
                    </option>
                    <option value="melt">Metallwert (Spotpreis)</option>
                  </select>
                  <span className="field-hint">
                    {retailLoading ? (
                      <span className="price-loading">
                        <Loader2 size={12} className="spin" /> Händlerpreis wird geladen …
                      </span>
                    ) : retailQuote ? (
                      <>
                        GOLD.DE: Ankauf{' '}
                        {retailQuote.bid !== undefined
                          ? formatMoney(displayRetail(retailQuote.bid), currency)
                          : '–'}{' '}
                        · Verkauf {formatMoney(displayRetail(retailQuote.ask), currency)}
                      </>
                    ) : form.catalogId && hasGoldDeReference(form.catalogId) ? (
                      retailError ?? 'Kein Händlerpreis verfügbar – Metallwert wird verwendet.'
                    ) : (
                      'Für diese Position ist kein Händlerpreis hinterlegt.'
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="preview-strip sale-preview">
              <div>
                <span>Verkaufsmenge</span>
                <strong>
                  {Number.isFinite(saleQuantityNumber)
                    ? `${formatNumber(saleQuantityNumber, 4)} Stk. · ${formatGrams(saleFineTotal)}`
                    : '–'}
                </strong>
              </div>
              <div>
                <span>Verkaufserlös</span>
                <strong>{formatMoney(salePreviewTotal, saleCurrency)}</strong>
              </div>
              <div>
                <span>Restbestand</span>
                <strong>
                  {saleRemaining === undefined
                    ? '–'
                    : `${formatNumber(Math.max(0, saleRemaining), 4)} Stk.`}
                </strong>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title">Verkaufsdaten</div>
              <div className="form-grid purchase-grid">
                <div className="field">
                  <label htmlFor="sale-date">Verkaufsdatum</label>
                  <input
                    id="sale-date"
                    type="date"
                    value={saleDate}
                    max={todayKey()}
                    onChange={(event) => setSaleDate(event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sale-total">Verkaufspreis gesamt</label>
                  <input
                    id="sale-total"
                    inputMode="decimal"
                    value={saleTotal}
                    onChange={(event) => {
                      setSaleTotal(event.target.value)
                      setSaleTotalTouched(true)
                    }}
                    placeholder="0,00"
                  />
                  <span className="field-hint">
                    {saleTotalTouched && saleCalculatedTotal !== undefined ? (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => setSaleTotalTouched(false)}
                      >
                        Vorschlag {formatMoney(saleCalculatedTotal, saleCurrency)} übernehmen
                      </button>
                    ) : (
                      'Wird aus Preisbasis × Menge vorgeschlagen.'
                    )}
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="sale-currency">Währung</label>
                  <select
                    id="sale-currency"
                    value={saleCurrency}
                    onChange={(event) => setSaleCurrency(event.target.value as Currency)}
                  >
                    {CURRENCIES.map((entry) => (
                      <option key={entry} value={entry}>
                        {CURRENCY_LABELS[entry]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </>
        )}

        {error && <div className="inline-alert">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            className="button primary"
            onClick={submit}
            disabled={
              saving ||
              (transaction === 'sell' &&
                (!saleGroup ||
                  saleStockError ||
                  !Number.isFinite(saleQuantityNumber) ||
                  saleQuantityNumber <= 0))
            }
          >
            {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            {holding
              ? 'Änderungen speichern'
              : transaction === 'sell'
                ? 'Verkauf erfassen'
                : 'Kauf erfassen'}
          </button>
        </div>
      </div>
    </div>
  )
}
