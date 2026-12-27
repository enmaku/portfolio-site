/** The licence notices the rules ingest publishes beside the rules files (scripts/critcrafter-notices-lib.mjs). */
export const LICENCES_PATH = '/projects/critcrafter/licences'
export const TABLES_LICENCE = 'https://github.com/enmaku/portfolio-site/blob/main/scripts/critcrafter-hand-authored/LICENSE.md'

export const NOTICES = [
  { license: 'ORC', title: 'ORC License', path: 'critcrafter/rules/orc/NOTICE.txt' },
  { license: 'OGL', title: 'Open Game License', path: 'critcrafter/rules/ogl/LICENSE.txt' },
]

export async function loadNotice(url, fetchFn = fetch) {
  const res = await fetchFn(url)
  // For an address it doesn't know, the site answers with its own page.
  const isText = res.headers.get('content-type')?.startsWith('text/plain')
  if (!res.ok || !isText) throw new Error(`No licence notice at ${url} (${res.status})`)
  return res.text()
}
