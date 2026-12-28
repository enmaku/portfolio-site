// Bulk carried and the two limits, 5 and 10 plus Strength (Player Core, "Bulk"). None with the No bulk tracking house rule.
import { coinTenths, weigh } from '../../gear/bulk.js'

const SIZE = { tiny: [0.5, 'Tiny'], lg: [2, 'Large'], huge: [4, 'Huge'], grg: [8, 'Gargantuan'] }

export default function bulk({ build, actor, attribute, gear }) {
  const { variants, inventory } = build.character
  if (variants.noBulkTracking) return []
  const coins = variants.weightlessCoins ? 0 : coinTenths(inventory.money)
  const limit = (key, label, base, addend) => {
    const lines = [{ label: 'Base', value: base, type: 'base' }, attribute('str'), { label: 'Feats and items', value: actor.data.inventory?.bulk?.[addend] || 0, type: 'untyped' }].filter((l) => l.value || l.type !== 'untyped')
    const [times, size] = SIZE[actor.size] || []
    const sum = lines.reduce((n, l) => n + l.value, 0)
    if (size) lines.push({ label: `${size} size`, value: Math.floor(sum * times) - sum, type: 'untyped' })
    return { key, label, base: lines, selectors: [] }
  }
  return [
    { key: 'bulk', label: 'Bulk carried', selectors: [], base: [{ label: 'Items', value: weigh(gear.filter((g) => !g.granted)).carried / 10, type: 'base' }, coins && { label: 'Coins', value: coins / 10, type: 'untyped' }] },
    limit('bulk-encumbered', 'Encumbered over', 5, 'encumberedAfterAddend'),
    limit('bulk-max', 'Maximum Bulk', 10, 'maxAddend'),
  ]
}
