// A published prerequisite as a predicate (rules/predicate.js) about what the character has: see standing.js for the terms.
// A part that can't be read becomes the term "unread:<text>", which is never true or false, so it can't pass silently.
import { SKILLS, ATTRIBUTES, loreId } from '../text/labels.js'
import { optionsNamed, optionsOfKind, isKind, plain } from './names.js'

const RANK = { trained: 1, expert: 2, master: 3, legendary: 4 }
const ATTRIBUTE = Object.fromEntries(['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].map((name, i) => [name, ATTRIBUTES[i]]))
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5 }
const SIZE = { tiny: 'tiny', small: 'sm', medium: 'med', large: 'lg' }
// The skills Recall Knowledge uses (Player Core, "Recall Knowledge"), Lore included.
const RECALL = ['arcana', 'crafting', 'medicine', 'nature', 'occultism', 'religion', 'society']
const unread = (text) => `unread:${text}`
const any = (list) => (list.length === 1 ? list[0] : { or: list })
const all = (list) => (list.length === 1 ? list[0] : { and: list })
const ranked = (key, n) => ({ gte: [`${key}:rank`, n] })
const isUnread = (p) => typeof p === 'string' && p.startsWith('unread:')

const cache = new WeakMap()
/** @returns {{ text: string, category: string, predicate: any }} category: what kind of text it was, for the coverage report */
export function prerequisiteOf(book, text) {
  if (!cache.has(book)) cache.set(book, new Map())
  const known = cache.get(book)
  if (!known.has(text)) known.set(text, { text, ...read(book, text.trim().replace(/\.$/, '').replace(/\s+/g, ' ')) })
  return known.get(text)
}

function read(book, text) {
  const written = book.prerequisites.get(plain(text))
  if (written) return { category: 'hand-authored', predicate: written }
  return single(book, text) || list(book, text) || { category: 'unparsed', predicate: unread(text) }
}

function single(book, text) {
  for (const [category, reader] of READERS) {
    const predicate = reader(text, book)
    if (predicate) return { category, predicate }
  }
  return null
}

const READERS = [
  ['rank', rank],
  ['attribute', attribute],
  ['trait, size, sense or Speed', body],
  ['companion or familiar', pet],
  ['feat, feature or heritage', named],
  ['how many', count],
  ['other', other],
]

/* ---------- ranks ---------- */
const GEAR = { 'unarmored defense': 'unarmored', 'light armor': 'light', 'medium armor': 'medium', 'heavy armor': 'heavy', 'simple weapons': 'simple', 'martial weapons': 'martial', 'all martial weapons': 'martial', 'advanced weapons': 'advanced', 'unarmed attacks': 'unarmed' }
const allSkills = (n) => [...Object.keys(SKILLS), 'lore'].map((id) => ranked(`skill:${id}`, n))

function rank(text) {
  const parts = text.split(/ and (?=(?:trained|expert|master|legendary)\b)/i)
  if (parts.length === 2) {
    const other = parts[1].match(/^(\w+) in at least one other$/i)
    const first = parts[0].match(/^(\w+) in at least one of (.+)$/i)
    if (other && first) {
      const [n, m] = [RANK[first[1].toLowerCase()], RANK[other[1].toLowerCase()]]
      const ids = first[2].split(/,\s*(?:or\s+)?|\s+or\s+/i).map((s) => s.toLowerCase())
      if (!ids.every((id) => SKILLS[id])) return null
      return { or: ids.map((b) => ({ and: [ranked(`skill:${b}`, m), any(ids.filter((a) => a !== b).map((a) => ranked(`skill:${a}`, n)))] })) }
    }
  }
  const read = parts.map((p) => { const m = p.match(/^(trained|expert|master|legendary)\s+(?:in|at|with)?\s*(.+)$/i); return m && ranksIn(m[2], RANK[m[1].toLowerCase()]) })
  return read.every(Boolean) ? all(read) : null
}

function ranksIn(what, n) {
  const text = what.replace(/^(at least one of|either)\s+/i, '')
  const phrase = plain(text)
  if (/^(at least one|a) skill$/.test(phrase)) return { or: allSkills(n) }
  if (/^a skill with the recall knowledge action$/.test(phrase)) return { or: [...RECALL, 'lore'].map((id) => ranked(`skill:${id}`, n)) }
  if (phrase === 'at least one saving throw') return { or: ['fortitude', 'reflex', 'will'].map((s) => ranked(`save:${s}`, n)) }
  if (/^any kind of weapon or unarmed attacks?$/.test(phrase)) return ranked('weapon', n)
  const groups = phrase.match(/^at least one weapon from the (\w+)(?: or (\w+))? weapon group$/)
  if (groups) return any(groups.slice(1).filter(Boolean).map((g) => ranked(`weapon:group:${g}`, n)))
  // "A and B", "A, B, or C", "A and either B or C"
  const ands = text.split(/,?\s+and\s+/i)
  const read = ands.map((part) => {
    const ors = part.replace(/^either\s+/i, '').split(/,\s*(?:or\s+)?|\s+or\s+/i).map((x) => rankOf(x, n))
    if (ors.includes(null)) return null
    // With an "and" about, commas alone join by "and" too.
    return ands.length > 1 && !/\sor\s/i.test(part) ? all(ors) : any(ors)
  })
  return read.includes(null) ? null : all(read)
}

function rankOf(text, n) {
  const word = plain(text)
  if (SKILLS[word] || word === 'lore') return ranked(`skill:${word}`, n)
  if (/^[\w' -]+ lore$/i.test(text) && !/^(any|a|your)\b/i.test(text)) return ranked(`skill:${loreId(text)}`, n)
  if (word === 'perception') return ranked('perception', n)
  const save = word.match(/^(fortitude|reflex|will)( saves?)?$/)
  if (save) return ranked(`save:${save[1]}`, n)
  return GEAR[word] ? ranked(`proficiency:${GEAR[word]}`, n) : null
}

/* ---------- attributes ---------- */
function attribute(text) {
  const names = Object.keys(ATTRIBUTE).join('|')
  const both = text.match(new RegExp(`^(${names}) or (${names}) \\+(\\d)$`, 'i'))
  if (both) return any([both[1], both[2]].map((a) => ({ gte: [`attribute:${ATTRIBUTE[a.toLowerCase()]}`, Number(both[3])] })))
  const read = text.split(/\s+or\s+/i).map((part) => part.match(new RegExp(`^(${names}) \\+(\\d)$`, 'i')))
  return read.every(Boolean) ? any(read.map((m) => ({ gte: [`attribute:${ATTRIBUTE[m[1].toLowerCase()]}`, Number(m[2])] }))) : null
}

/* ---------- traits, size, senses, Speeds ---------- */
function body(text) {
  const t = plain(text)
  if (/^you are not sanctified with the holy or unholy trait$/.test(t)) return { nor: ['self:trait:holy', 'self:trait:unholy'] }
  if (/^holy or unholy( trait)?$/.test(t)) return { or: ['self:trait:holy', 'self:trait:unholy'] }
  const holy = t.match(/^(?:you (are|are not|aren't) )?(holy|unholy)$/)
  if (holy) return holy[1] && holy[1] !== 'are' ? { not: `self:trait:${holy[2]}` } : `self:trait:${holy[2]}`
  const traits = t.split(/,\s*(?:or\s+)?|\s+or\s+/).map((x) => x.match(/^(\w+) trait$/))
  if (traits.every(Boolean)) return any(traits.map((m) => `self:trait:${m[1]}`))
  const size = t.match(/^(\w+)(?: or (\w+))? size$/)
  if (size && size.slice(1).every((s) => !s || SIZE[s])) return any(size.slice(1).filter(Boolean).map((s) => `self:size:${SIZE[s]}`))
  if (t === 'low-light vision') return { or: ['sense:low-light-vision', { and: ['sense:darkvision', unread('whether darkvision is enough')] }] }
  if (['darkvision', 'scent'].includes(t)) return `sense:${t}`
  const speed = t.match(/^you (have|don't have) a (swim|climb|fly|burrow) speed$/)
  if (speed) return speed[1] === 'have' ? `speed:${speed[2]}` : { not: `speed:${speed[2]}` }
  return null
}

/* ---------- entries by name ---------- */
function named(text, book) {
  const bare = text.replace(/ (?:(?:skill|class|general) )?feat$/i, '')
  const found = [text, bare].map((x) => optionsNamed(book, x)).find((x) => x.length)
  if (found) return any(found)
  // "Iruxi Armaments (Claws)": the feat with one of its own choices made.
  const inner = text.match(/^(.+) \((.+)\)$/)
  const home = inner ? optionsNamed(book, inner[1]) : []
  return home.length ? any(home.map((o) => `chosen:${o}:${plain(inner[2]).replace(/s$/, '')}`)) : null
}

/** "animal companion" and "familiar" in lower case mean the creature, however it was gained; "Animal Companion" is the feat. */
function pet(text, book) {
  if (/^(an )?animal companion$/.test(text)) return { or: [...optionsNamed(book, text.replace(/^an /, '')), unread(text)] }
  if (/^(a )?familiar$/.test(text)) return { or: [...optionsNamed(book, 'Familiar'), { gte: ['familiar-abilities', 1] }, unread(text)] }
  return null
}

/* ---------- numbers of things ---------- */
function count(text) {
  const t = plain(text)
  const languages = t.match(/^you speak at least (\w+) languages$/)
  if (languages && COUNT[languages[1]]) return { gte: ['languages', COUNT[languages[1]]] }
  const stances = t.match(/^at least (\w+) stances?(?: feat)?$/)
  if (stances && COUNT[stances[1]]) return { gte: ['with-trait:stance', COUNT[stances[1]]] }
  const oath = t.match(/^any feat with the (\w+) trait$/)
  if (oath) return { gte: [`with-trait:${oath[1]}`, 1] }
  const both = t.match(/^any (\w+) (lineage) feat$/)
  if (both) return { gte: [`with-trait:${both[1]}+${both[2]}`, 1] }
  const hp = t.match(/^class granting no more hit points per level than (\d+) \+ your constitution modifier$/)
  return hp ? { lte: ['class-hp', Number(hp[1])] } : null
}

/* ---------- the rest ---------- */
function other(text, book) {
  const t = plain(text)
  const speaks = t.match(/^you speak (\w+)$/)
  if (speaks) return `language:${speaks[1]}`
  if (t === 'you have a versatile heritage') return any(book.list('heritage').filter((e) => !e.system.ancestry).map((e) => `heritage:${e.id.split(':')[1]}`))
  const font = t.match(/^(harmful|healing) font$/)
  if (font) return `divine-font:${font[1] === 'harmful' ? 'harm' : 'heal'}`
  // The instincts with a damage type of their own for Rage (Player Core 2 pg. 74-75, Rage of Elements pg. 54, Severed at the Root pg. 70).
  if (t === 'an instinct that allows you to change your additional damage from rage to a different damage type') return any(['dragon', 'spirit', 'elemental', 'decay'].map((i) => `feature:${i}-instinct`))
  const tradition = t.match(/^bloodline (?:that|the) grants (arcane|divine|occult|primal) spells$/)
  if (tradition) return `feature:bloodline:tradition:${tradition[1]}`
  const heritage = t.match(/^any heritage except (\w+)$/)
  if (heritage) return any(optionsOfKind(book, 'heritage').filter((o) => !o.startsWith(`heritage:${heritage[1]}`)))
  const kind = t.match(/^any (.+)$/)
  if (kind && isKind(book, kind[1])) return any(optionsOfKind(book, kind[1]))
  // A class that casts spells by itself does; anyone else might, through a feat or an item.
  if (/^(able to cast spells|ability to cast spells from spell slots|spellcasting class feature)$/.test(t)) return { or: [ranked('spellcasting', 1), unread(text)] }
  return null
}

/* ---------- lists ---------- */
function list(book, text) {
  // "not", "except" or "depending on" changes what an "or" means: those texts are read whole or not at all. So are asides in brackets.
  if (/^(at least|your eidolon)\b/i.test(text)) return null
  if (/\b(not|except|unless|no|depending)\b|n't\b|[()]/i.test(text)) return null
  const [hasOr, hasAnd] = [/\sor\s/i.test(text), /\sand\s/i.test(text)]
  if (hasOr && hasAnd) return null
  const parts = text.split(hasOr ? /,\s*(?:or\s+)?|\s+or\s+/i : /,\s*(?:and\s+)?|\s+and\s+/i).filter(Boolean)
  if (parts.length < 2) return null
  const read = parts.map((p, i) => (i < parts.length - 1 && shared(book, p, parts.at(-1))) || single(book, p)?.predicate || unread(p))
  const open = read.filter(isUnread).length
  if (open === read.length) return null
  const flat = read.flatMap((p) => (hasOr && p.or ? p.or : [p]))
  return { category: open ? 'partly parsed' : 'list', predicate: hasOr ? { or: flat } : { and: flat } }
}

/** "abyssal" of "abyssal or carcharodon merfolk heritage": what the last item's closing words make of an earlier one. */
function shared(book, part, last) {
  const words = last.split(' ')
  for (let i = 1; i < words.length; i++) {
    const tail = words.slice(i).join(' ')
    const found = optionsNamed(book, `${part} ${tail}`)
    if (!found.length) continue
    // "Guardian or Sentinel Dedication" can mean the class as well as its dedication feat.
    return any(/^dedication$/i.test(tail) ? [...new Set([...optionsNamed(book, part), ...found])] : found)
  }
  return null
}
