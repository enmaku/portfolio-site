// What a sorcerer's bloodline or an oracle's mystery says of its magic: the tradition and the spells it adds by itself ("Sorcerous Gifts", or
// "Granted Spells" in the older books). The packs give both only in the entry's text: one line of links by rank, and a list
// for an entry's own choice (the element, the genie, the dragon's tradition).
const parsed = new WeakMap()
const ITEM = /<a data-ref="Compendium\.pf2e\.spells-srd\.Item\.([^"]+)"[^>]*>[^<]*<\/a>/g

/** { rank: spell name } of one line, 0 for the cantrip. */
function byRank(html) {
  const text = html.replace(ITEM, '[$1]').replace(/<[^>]+>/g, ' ')
  const out = {}
  for (const [, rank, name] of text.matchAll(/(cantrip|\d+(?=st|nd|rd|th))(?:st|nd|rd|th)?\s*:?\s*\[([^\]]+)\]/g)) out[rank === 'cantrip' ? 0 : Number(rank)] = name
  return out
}

function read(book, entry) {
  if (parsed.has(entry)) return parsed.get(entry)
  const text = entry.description || ''
  const byName = new Map(book.list('spell').map((s) => [s.name, s.id]))
  const ids = (lines) => Object.fromEntries(Object.entries(byRank(lines)).map(([r, n]) => [r, byName.get(n)]).filter(([, id]) => id))
  const paragraph = text.match(/<strong>(?:Sorcerous Gifts|Granted Spells)<\/strong>(?:\s*<\/p>\s*<ul>.*?<\/ul>|.*?<\/p>)/s)?.[0] || ''
  const variants = {}
  for (const [, item] of text.matchAll(/<li>(.*?)<\/li>/gs)) {
    const name = item.match(/<strong>([A-Za-z]+)/)?.[1].toLowerCase()
    if (name) variants[name] = { ...variants[name], ...ids(item) }
  }
  const tradition = text.match(/<strong>(?:Tradition|Spell List)<\/strong>\s*(arcane|divine|occult|primal)/)?.[1] || null
  const out = { tradition, gifts: ids(paragraph), variants }
  parsed.set(entry, out)
  return out
}

/**
 * { tradition, gifts: { rank: spell id } } for a bloodline as it is taken. `selected` is the entry's answered choices; the
 * tradition is null and some gifts are missing while a choice that decides them is open.
 */
export function bloodlineOf(book, entry, selected = {}) {
  const { tradition, gifts, variants } = read(book, entry)
  const answer = Object.values(selected)[0]
  // A dragon exemplar is listed by its tradition; an element or a genie by its own name.
  const names = [answer?.tradition, answer?.slug, typeof answer === 'string' ? answer : null]
  const variant = names.map((n) => n && variants[n]).find(Boolean)
  return { tradition: tradition || answer?.tradition || null, gifts: { ...gifts, ...variant } }
}
