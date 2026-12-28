/**
 * The text a rule element adds to a description. Foundry keeps it in its localisation files (`static/lang/*en.json`), so the bundle
 * takes each string it needs from there. Only these: other keys in rule elements are never shown.
 */
import { cleanDescriptionHtml } from './critcrafter-ingest-lib.mjs'

const lookup = (lang, key) => lang.map((file) => key.split('.').reduce((o, k) => o?.[k], file)).find((v) => typeof v === 'string')

function localised(value, lang, id) {
  // A key with a `{...}` in it is only known once a character is: left as it is, so the engine reports it.
  if (typeof value !== 'string' || !value.startsWith('PF2E.') || value.includes('{')) return value
  const found = lookup(lang, value)
  if (found === undefined) throw new Error(`${id}: no localisation for ${value}`)
  return cleanDescriptionHtml(found.replace(/@Localize\[([^\]]+)\]/g, (_, key) => localised(key, lang, id)))
}

/** An entry's `system` with the text of its description alterations in place of their keys. */
export function localiseRules(system, lang, id) {
  if (!system.rules?.some((r) => r.key === 'ItemAlteration' && r.property === 'description')) return system
  const one = (v) => (typeof v === 'string' || !v ? localised(v, lang, id) : { ...v, ...(v.title && { title: localised(v.title, lang, id) }), ...(v.text && { text: localised(v.text, lang, id) }) })
  return {
    ...system,
    rules: system.rules.map((r) => (r.key === 'ItemAlteration' && r.property === 'description' ? { ...r, value: Array.isArray(r.value) ? r.value.map(one) : one(r.value) } : r)),
  }
}
