import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { catalogItem, searchCatalog, type CatalogItem } from '@shared/catalog'
import { type RetailQuote } from '@shared/types'
import { formatGrams, formatMoney } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { catalogDisplayName } from '../lib/catalogNames'
import { MetalBadge } from './MetalBadge'

export function CatalogCombobox({
  value,
  retail,
  retailEnabled = true,
  disabled,
  onSelect
}: {
  value: string
  retail?: Record<string, RetailQuote>
  retailEnabled?: boolean
  disabled?: boolean
  onSelect: (item: CatalogItem | undefined) => void
}): React.JSX.Element {
  const selected = catalogItem(value)
  const { t } = useI18n()
  const [query, setQuery] = useState(selected?.name ?? '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [extraQuotes, setExtraQuotes] = useState<Record<string, RetailQuote>>({})
  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const requested = useRef(new Set<string>())

  const quotes = useMemo(
    () => ({ ...(retail ?? {}), ...extraQuotes }),
    [retail, extraQuotes]
  )

  useEffect(() => {
    if (selected) setQuery(selected.name)
  }, [selected?.id, selected?.name])

  useEffect(() => {
    function onPointerDown(event: MouseEvent): void {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [])

  const options = useMemo(() => {
    const term = query.trim().toLowerCase()
    const result = searchCatalog(query)
    const score = (entry: CatalogItem): number => {
      const name = entry.name.toLowerCase()
      let value = 0
      if (term && name.startsWith(term)) value += 100
      if (term && name.includes(term)) value += 40
      if (entry.popular) value += 15
      if (entry.kind === 'coin') value += 2
      return value
    }
    return [...result].sort((a, b) => score(b) - score(a)).slice(0, 40)
  }, [query])

  useEffect(() => {
    setActive(0)
  }, [query, open])

  useEffect(() => {
    if (!open || !retailEnabled || query.trim().length < 2 || options.length === 0) return
    const missing = options
      .slice(0, 6)
      .map((entry) => entry.id)
      .filter((id) => !quotes[id] && !requested.current.has(id))
    if (missing.length === 0) return
    const timer = setTimeout(() => {
      for (const id of missing) requested.current.add(id)
      void window.api.retail
        .quotes({ catalogIds: missing })
        .then((result) => {
          setExtraQuotes((current) => ({ ...current, ...result.quotes }))
          for (const id of missing) {
            if (!result.quotes[id]) requested.current.delete(id)
          }
        })
        .catch(() => {
          for (const id of missing) requested.current.delete(id)
        })
    }, 450)
    return () => clearTimeout(timer)
  }, [open, options, quotes, retailEnabled])

  function choose(entry: CatalogItem): void {
    setQuery(entry.name)
    setOpen(false)
    onSelect(entry)
    inputRef.current?.blur()
  }

  function clear(): void {
    setQuery('')
    setOpen(false)
    onSelect(undefined)
    inputRef.current?.focus()
  }

  return (
    <div className="catalog-combobox" ref={wrapperRef}>
      <div className="catalog-input-wrap">
        <Search size={15} className="catalog-search-icon" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          disabled={disabled}
          placeholder={t('catalog.searchPlaceholder')}
          onChange={(event) => {
            const next = event.target.value
            setQuery(next)
            setOpen(true)
            if (selected && next !== selected.name) onSelect(undefined)
          }}
          onFocus={() => {
            setOpen(true)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
              setActive((current) => Math.min(current + 1, options.length - 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((current) => Math.max(current - 1, 0))
            } else if (event.key === 'Enter') {
              const entry = options[active]
              if (open && entry) {
                event.preventDefault()
                choose(entry)
              }
            } else if (event.key === 'Escape') {
              if (open) {
                event.stopPropagation()
                setOpen(false)
              }
            }
          }}
        />
        {query.length > 0 && (
          <button
            type="button"
            className="catalog-clear"
            onClick={clear}
            aria-label={t('common.clear')}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <div className="catalog-dropdown" role="listbox">
          {options.length === 0 ? (
            <div className="catalog-empty">{t('catalog.noResults')}</div>
          ) : (
            options.map((entry, index) => {
              const quote = quotes[entry.id]
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`catalog-option ${index === active ? 'active' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(entry)}
                >
                  <MetalBadge metal={entry.metal} size={28} />
                  <span className="catalog-option-main">
                    <strong>{catalogDisplayName(entry.id, entry.name, t)}</strong>
                    <span>
                      {t(`metal.${entry.metal}`)} ·{' '}
                      {entry.kind === 'coin' ? t('catalog.coin') : t('catalog.bar')} ·{' '}
                      {formatGrams(entry.fineWeightG)} {t('common.fine')}
                    </span>
                  </span>
                  {quote && (
                    <span className="catalog-option-price">
                      {formatMoney(quote.ask, 'EUR')}
                      <small>{t('catalog.sale')}</small>
                    </span>
                  )}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

