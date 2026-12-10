/**
 * Strength of Thousands hero source: `/projects/critcrafter?hero=<slug>` loads the stored Pathbuilder
 * `build` from the SoT GitHub Pages site instead of Pathbuilder, so the sheet does not depend on a
 * Pathbuilder id staying stable. Only `heroes/<slug>.json` under the fixed base is ever fetched.
 */

export const SOT_BASE_DEFAULT = 'https://enmaku.github.io/strength-of-thousands/'

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * @param {unknown} input
 * @returns {string | null} Lowercased slug, or null when it is not a plain hero slug.
 */
export function parseHeroSlug(input) {
  const slug = String(input ?? '').trim().toLowerCase()
  return SLUG_RE.test(slug) && slug.length <= 64 ? slug : null
}

/**
 * @param {string} slug A slug accepted by parseHeroSlug.
 * @param {string} [base]
 */
export function heroJsonUrl(slug, base = SOT_BASE_DEFAULT) {
  const b = base ? (base.endsWith('/') ? base : `${base}/`) : SOT_BASE_DEFAULT
  return `${b}heroes/${slug}.json`
}

/** Table-state store key for a hero; cannot collide with a numeric Pathbuilder id. */
export function heroStoreKey(slug) {
  return `sot:${slug}`
}
