/**
 * The licence notices published beside the rules bundle: one text per file set, naming every book that ships in it.
 * Pure. The books' own lines are in critcrafter-hand-authored/attributions.json (format in its README).
 */
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** How we ask to be credited: ORC License III.b.ii, and our line in the OGL's Section 15 (OGL section 6). */
const CREDIT = 'CritCrafter rules data © 2026, github.com/enmaku/portfolio-site'

const ORIGIN = `The files are made from the data of the Foundry VTT Pathfinder 2e system (github.com/foundryvtt/pf2e) at the commit manifest.json names. CritCrafter adds corrections and tables of its own, and leaves out images and creature descriptions. Each entry names its book and licence.

CritCrafter is an independent project. It is not published, endorsed or approved by Paizo Inc. or Foundry Gaming LLC.`

const orcNotice = (rows) => `RULES CONTENT UNDER THE ORC LICENSE

This notice covers every rules file in the orc folder.

ORC Notice

This product is licensed under the ORC License located at the Library of Congress at TX 9-307-067 and available online at various locations. All warranties are disclaimed as set forth therein.

The licence can be read at https://paizo.com/orclicense

Attribution

This product is based on the following Licensed Material:

${rows.map((r) => r.notice).join('\n\n')}

If you use our Licensed Material in your own published works, please credit us as follows:

${CREDIT}

Reserved Material

Reserved Material elements in this product include all elements designated as Reserved Material under the ORC License, among them trademarks and the proper nouns of the books above (characters, deities, organizations, locations). They are not offered under the licence.

Expressly Designated Licensed Material

This product contains no Expressly Designated Licensed Material.

About these files

${ORIGIN}
`

function section15(rows) {
  const lines = [...rows.flatMap((r) => r.upstream ?? []).sort(byCodePoint), ...rows.map((r) => r.notice), CREDIT]
  // Two books may copy one source's line with and without its full stop.
  return [...new Map(lines.map((line) => [line.replace(/\.$/, ''), line])).values()]
}

const oglNotice = (rows, oglText) => `RULES CONTENT UNDER THE OPEN GAME LICENSE

This notice covers every rules file in the ogl folder. The rules text and numbers in these files are Open Game Content, used and distributed under the Open Game License Version 1.0a below. Product Identity, as section 1(e) of the licence defines it, is not Open Game Content.

About these files

${ORIGIN}

${oglText.trim()}

15. COPYRIGHT NOTICE

Open Game License v 1.0 Copyright 2000, Wizards of the Coast, Inc.

System Reference Document. Copyright 2000. Wizards of the Coast, Inc; Authors: Jonathan Tweet, Monte Cook, Skip Williams, based on material by E. Gary Gygax and Dave Arneson.

${section15(rows).join('\n\n')}
`

/** The attribution rows of one licence; throws unless they are exactly the books shipped under it. */
function creditedBooks(license, books, attributions) {
  const shipped = new Set(books.filter((b) => b.license === license).map((b) => b.title))
  const rows = attributions.filter((a) => a.licenses.includes(license))
  const missing = [...shipped].filter((title) => !rows.some((r) => r.title === title))
  if (missing.length) throw new Error(`${missing.join('; ')}: shipped as ${license} without an attribution`)
  const unused = rows.filter((r) => !shipped.has(r.title)).map((r) => r.title)
  if (unused.length) throw new Error(`${unused.join('; ')}: attribution for a book not shipped as ${license}`)
  return rows.sort((a, b) => byCodePoint(a.title, b.title))
}

/**
 * @param {object} input
 * @param {{title: string, license: string}[]} input.books every shipped book and the licence tag it ships under;
 *   repeats are fine (bundle entries, or the build report's counts)
 * @param {object[]} input.attributions attributions.json
 * @param {string} input.oglText sections 1 to 14 of the Open Game License
 * @returns {{path: string, license: string, content: string}[]}
 */
export function buildNotices({ books, attributions, oglText }) {
  for (const row of attributions) {
    for (const field of ['notice', 'source']) {
      if (!row[field]?.trim()) throw new Error(`${row.title}: attribution without a ${field}`)
    }
  }
  return [
    { path: 'orc/NOTICE.txt', license: 'ORC', content: orcNotice(creditedBooks('ORC', books, attributions)) },
    { path: 'ogl/LICENSE.txt', license: 'OGL', content: oglNotice(creditedBooks('OGL', books, attributions), oglText) },
  ]
}
