import { describe, expect, it } from 'vitest'
import { CATALOG } from '../src/shared/catalog'
import {
  GOLD_DE_REFERENCES,
  goldDeUrl,
  parseGoldDePage
} from '../src/shared/retail'

const fixture = `
<input type="hidden" id="cha_stueckelung" value="1 oz">
<div class="pv-row" id="row-pv-1">
  <div class="pv-stkl hidden-xs">Einheit: 1 oz</div>
  <span data-iframe="/ajax/meldung.php?pco=1&hco=1&preis=3383.5500&preis_ankauf=3341.6600"></span>
</div>
<div class="pv-row" id="row-pv-2">
  <div class="pv-pinfo"><div class="pv-titel">Maple Leaf</div>
  <div class="pv-stkl hidden-xs">Einheit: 1 oz</div></div>
  <span class="pVsuvTXT">2. Wahl</span>
  <span data-iframe="/ajax/meldung.php?pco=2&hco=2&preis=3200.0000&preis_ankauf=3100.0000"></span>
</div>
<div class="pv-row" id="row-pv-3">
  <div class="pv-stkl hidden-xs">Einheit: 1 oz</div>
  <span data-iframe="/ajax/meldung.php?pco=3&hco=3&preis=3404.1700&preis_ankauf=3256.6800"></span>
</div>
<div class="pv-row" id="row-pv-4">
  <div class="pv-stkl hidden-xs">Einheit: 1/2 oz</div>
  <span data-iframe="/ajax/meldung.php?pco=4&hco=4&preis=1700.0000&preis_ankauf=1600.0000"></span>
</div>
<div class="pv-row" id="row-pv-5">
  <div class="pv-stkl hidden-xs">Einheit: 1 oz</div>
  <span data-iframe="/ajax/meldung.php?pco=5&hco=5&preis=3600.0000&preis_ankauf=4000.0000"></span>
</div>
<div class="preise">Preise zuletzt geladen: 29.11.2026 - 21:27 Uhr</div>
`

describe('GOLD.DE retail parser', () => {
  it('uses the cheapest ask and best bid for the requested unit', () => {
    const result = parseGoldDePage(fixture, '1 oz')
    expect(result.ask).toBe(3383.55)
    expect(result.bid).toBe(3341.66)
    expect(result.unit).toBe('1 oz')
    expect(result.date).toBe('2026-11-29')
    expect(result.offerCount).toBe(4)
  })

  it('rejects a page that delivered a different unit', () => {
    expect(() => parseGoldDePage(fixture, '1/2 oz')).toThrow(/nicht geliefert/)
  })

  it('has references for every supported catalog item', () => {
    const ids = new Set(CATALOG.map((entry) => entry.id))
    for (const catalogId of Object.keys(GOLD_DE_REFERENCES)) {
      expect(ids.has(catalogId)).toBe(true)
    }
    expect(Object.keys(GOLD_DE_REFERENCES).length).toBeGreaterThan(40)
    expect(GOLD_DE_REFERENCES['gold-ducat']?.unit).toBe('3,44 g')
    expect(GOLD_DE_REFERENCES['gold-arche-noah-1oz']?.url).toContain('arche-noah')
    expect(GOLD_DE_REFERENCES['silver-arche-noah-1kg']?.unit).toBe('1 kg')
  })

  it('encodes the unit as stkl parameter', () => {
    const reference = GOLD_DE_REFERENCES['gold-krone-20']
    expect(reference).toBeDefined()
    expect(goldDeUrl(reference!)).toContain('stkl=6%2C1%20g')
  })
})
