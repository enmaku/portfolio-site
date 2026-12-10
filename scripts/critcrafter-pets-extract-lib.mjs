/**
 * Pure parts of the CritCrafter pet base-data extraction (docs/critcrafter/SPEC.md, "Pet base
 * tables and licence"; ADR 0032). No I/O here; scripts/critcrafter-pets-extract.mjs fetches the
 * pinned sources and writes the tables.
 *
 * Nothing is hand-transcribed: every number and every word of rules text in the tables comes from
 * one of three pinned upstream sources.
 *   module   TikaelSol/PF2e-Animal-Companions (animals, remaster eidolons, construct)
 *   foundry  foundryvtt/pf2e summoner class features (eidolon text; its Speed, size and senses win)
 *   pf2etools Pf2eTools data/companionsfamiliars.json (legacy eidolons; animal cross-check)
 * The only hand-held data are the Psychopomp correction the spec names, the gap-row names, and
 * the Boarhound alias, all below.
 */

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha']

const SIZES = { tiny: 'Tiny', sm: 'Small', med: 'Medium', lg: 'Large', huge: 'Huge', grg: 'Gargantuan' }
const SIZE_WORDS = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']

/** SPEC: Psychopomp "Scribe of the Dead" is corrected by hand (Pf2eTools has Con 16, Int 8, Wis 14). */
export const PSYCHOPOMP_CORRECTION = {
  eidolon: 'Psychopomp Eidolon',
  preset: 'Scribe of the Dead',
  to: { str: 12, dex: 18, con: 12, int: 14, wis: 12, cha: 10 },
  reason: 'hand correction (Psychopomp row), SPEC Pet base tables',
}

/** Animals Pathbuilder lists that the module does not have yet (SPEC: gaps stay gaps). */
export const EXPECTED_GAP_NAMES = ['Cu Sith', 'Giant Dragonfly', 'Unicorn']
export const GAP_REASON =
  'Feybound animal released after the pinned module commit; the sheet function shows the minimal card until the module adds it and the script is re-run'

/** SPEC: `Boarhound` aliases `Isgeri Boarhound`. */
export const ALIASES = [{ alias: 'Boarhound', target: 'Isgeri Boarhound' }]

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&rsquo;': '’' }
const ACTION_GLYPHS = { 1: '[one-action]', 2: '[two-actions]', 3: '[three-actions]', r: '[reaction]', f: '[free-action]' }

/** Replace `@Name[...]{label}` enrichers (bracket-balanced) via `fn(name, body, label)`. */
function replaceEnrichers(text, fn) {
  let out = ''
  let i = 0
  while (i < text.length) {
    const m = /@([A-Za-z]+)\[/y
    m.lastIndex = i
    const hit = text[i] === '@' ? m.exec(text) : null
    if (!hit) {
      out += text[i]
      i += 1
      continue
    }
    let depth = 1
    let j = m.lastIndex
    while (j < text.length && depth > 0) {
      if (text[j] === '[') depth += 1
      else if (text[j] === ']') depth -= 1
      j += 1
    }
    const body = text.slice(m.lastIndex, j - 1)
    let label = null
    if (text[j] === '{') {
      const end = text.indexOf('}', j)
      label = text.slice(j + 1, end)
      j = end + 1
    }
    out += fn(hit[1], body, label)
    i = j
  }
  return out
}

function enricherText(name, body, label) {
  if (label) return label
  if (name === 'UUID' || name === 'Compendium') return ''
  if (name === 'Damage') {
    const parts = body.split('|')[0]
    const groups = [...parts.matchAll(/([^[\],]+)\[([^\]]*)\]/g)].map((g) => `${g[1].trim()} ${g[2].replace(/,/g, ' ')}`)
    return groups.length ? groups.join(' plus ') : parts
  }
  if (name === 'Check') {
    const parts = body.split('|')
    const dc = parts.find((p) => p.startsWith('dc:'))?.slice(3)
    const type = parts.find((p) => p.startsWith('type:'))?.slice(5) ?? parts[0]
    return `${dc ? `DC ${dc} ` : ''}${type} check`
  }
  if (name === 'Template') {
    const parts = body.split('|')
    const type = parts.find((p) => p.startsWith('type:'))?.slice(5) ?? parts.find((p) => !p.includes(':')) ?? parts[0]
    const dist = parts.find((p) => p.startsWith('distance:'))?.slice(9)
    return `${dist ? `${dist}-foot ` : ''}${type}`
  }
  return body
}

/** Foundry enrichers and markup to plain text. Text is kept verbatim apart from markup. */
export function cleanText(html) {
  if (!html) return ''
  let s = String(html)
  s = s.replace(/<span class="pf2-icon">\s*([123rf])\s*<\/span>/g, (_, g) => ACTION_GLYPHS[g])
  s = replaceEnrichers(s, enricherText)
  s = s.replace(/<br\s*\/?>/g, ' ')
  s = s.replace(/<\/p>\s*<p>/g, '\n\n').replace(/<\/(?:li|h\d|tr)>/g, '\n')
  s = s.replace(/<[^>]+>/g, '')
  for (const [k, v] of Object.entries(ENTITIES)) s = s.split(k).join(v)
  return s
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')
}

/** `<p><strong>Label</strong> value</p>` paragraphs to ordered { label, value } pairs. */
export function labelledPairs(html) {
  const pairs = []
  for (const para of String(html ?? '').match(/<p>[\s\S]*?<\/p>/g) ?? []) {
    const re = /<strong>([\s\S]*?)<\/strong>/g
    const marks = []
    for (let m = re.exec(para); m; m = re.exec(para)) marks.push({ at: m.index, end: re.lastIndex, label: m[1] })
    for (let i = 0; i < marks.length; i += 1) {
      const raw = para.slice(marks[i].end, i + 1 < marks.length ? marks[i + 1].at : para.length - 4)
      let label = cleanText(marks[i].label)
      let value = cleanText(raw).replace(/[,;]\s*$/, '')
      const glued = /^(.*?)\s+([+–-]\d+|\d+)$/.exec(label)
      if (glued && !value) {
        label = glued[1]
        value = glued[2]
      }
      pairs.push({ label, value })
    }
  }
  return pairs
}

const num = (s) => Number(String(s).replace('–', '-').replace('+', ''))

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[()']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const tagOf = (pub) => ({ title: (pub?.title ?? '').trim(), license: pub?.license ?? '' })

function statValue(rules, ability) {
  const hit = rules.filter((r) => r.path === `system.abilities.${ability}.mod`)
  if (!hit.length) return null
  const [first, ...rest] = hit
  return rest.reduce((a, r) => (r.mode === 'add' ? a + r.value : Math.max(a, r.value)), first.value)
}

function skillRanks(rules) {
  const out = []
  for (const r of rules) {
    const m = /^system\.skills\.([a-z]+)\.rank$/.exec(r.path ?? '')
    if (!m) continue
    const id = m[1] === 'atheletics' ? 'athletics' : m[1]
    if (!out.includes(id)) out.push(id)
  }
  return out
}

function sizeOptions(system) {
  const choice = (system.rules ?? []).find((r) => r.key === 'ChoiceSet' && r.flag === 'companionSize')
  const picks = choice ? choice.choices.map((c) => SIZES[c.value]) : [SIZES[system.size]]
  const order = (s) => SIZE_WORDS.indexOf(s)
  return picks.sort((a, b) => order(a) - order(b)).filter((s, i, arr) => s && arr.indexOf(s) === i)
}

function immunityList(rules) {
  return rules.filter((r) => r.key === 'Immunity').flatMap((r) => [].concat(r.type))
}

/** "25 feet, climb 25 feet" / "fly 50 feet" / "20 feet" to { land?, climb?, ... }. */
export function parseSpeedLine(text) {
  const out = {}
  for (const part of String(text).split(',')) {
    const m = /^\s*(?:(burrow|climb|fly|swim)\s+)?(\d+)\s*feet/i.exec(part)
    if (m) out[m[1]?.toLowerCase() ?? 'land'] = Number(m[2])
  }
  return out
}

const ATTACK_RE =
  /^(Melee|Ranged)\s*(\[one-action\]|\[two-actions\]|\[three-actions\])?\s*(.+?)(?:\s*\(([^)]*)\))?,\s*Damage\s+(.+?)\.?$/

function attacksFromHtml(html) {
  const out = []
  for (const para of String(html ?? '').match(/<p>[\s\S]*?<\/p>/g) ?? []) {
    const m = ATTACK_RE.exec(cleanText(para))
    if (!m) continue
    out.push({
      name: m[3].trim(),
      actions: m[2] === '[two-actions]' ? 2 : m[2] === '[three-actions]' ? 3 : 1,
      traits: m[4] ? m[4].split(',').map((t) => t.trim()) : [],
      range: m[1].toLowerCase(),
      damage: m[5].trim(),
    })
  }
  return out
}

/** One module animal-companion ancestry doc to a table row. */
export function extractAnimalCompanion(doc, { maneuvers = new Map() } = {}) {
  const s = doc.system
  const rules = s.rules ?? []
  const pairs = labelledPairs(s.description?.value)
  const pick = (label) => pairs.find((p) => p.label === label)?.value ?? null
  const speeds = {}
  const speedLine = pick('Speed')
  if (speedLine) Object.assign(speeds, parseSpeedLine(speedLine))
  const ruleAbilities = {}
  const abilities = {}
  const printedLine = (String(s.description?.value ?? '').match(/<p>[\s\S]*?<\/p>/g) ?? [])
    .map((p) => cleanText(p))
    .find((t) => /^Str\s*[+–-]?\d/.test(t))
  const printed = printedLine ? parseAttributeLine(printedLine) : {}
  for (const a of ABILITIES) {
    ruleAbilities[a] = statValue(rules, a) ?? 0
    abilities[a] = printed[a] ?? ruleAbilities[a]
  }
  const abilitiesDiffer = ABILITIES.some((a) => abilities[a] !== ruleAbilities[a])
  const moduleSpeeds = {}
  const landPenalty = rules.filter((r) => r.key === 'FlatModifier' && r.selector === 'land-speed').reduce((n, r) => n + r.value, 0)
  if ((s.speed ?? 0) + landPenalty > 0) moduleSpeeds.land = s.speed + landPenalty
  for (const r of rules) if (r.key === 'BaseSpeed') moduleSpeeds[r.selector] = Number(r.value)
  const special = pick('Special')
  const maneuverUuid =
    rules.find((r) => r.path === 'flags.system.companionCompendia.advancedManeuver')?.value ??
    /@UUID\[([^\]]*Advanced-Maneuvers[^\]]*)\]/.exec(s.description?.value ?? '')?.[1]
  const maneuverId = /Item\.([A-Za-z0-9]+)$/.exec(maneuverUuid ?? '')?.[1]
  const maneuverDoc = maneuverId ? maneuvers.get(maneuverId) : null
  const maneuverName =
    (maneuverDoc ? maneuverDoc.name : null) ?? (cleanText(pick('Advanced Maneuver') ?? '') || null)
  const immunities = immunityList(rules)
  const printedHp = /(?:Hit Points|HP)\s*(\d+)/.exec(cleanText(s.description?.value))?.[1]
  const hp = printedHp ? Number(printedHp) : (s.hp ?? null)
  const differs = JSON.stringify(Object.entries(speeds).sort()) !== JSON.stringify(Object.entries(moduleSpeeds).sort())
  return {
    key: s.slug ?? slugify(doc.name),
    name: doc.name,
    ...(differs ? { moduleSpeeds } : {}),
    ...(abilitiesDiffer ? { moduleAbilities: ruleAbilities } : {}),
    ...tagOf(s.publication),
    remaster: Boolean(s.publication?.remaster),
    rarity: s.traits?.rarity ?? 'common',
    traits: s.traits?.value ?? [],
    hp,
    ...(printedHp && s.hp != null && s.hp !== hp ? { moduleHp: s.hp } : {}),
    abilities,
    sizes: sizeOptions({ ...s, rules }),
    skills: skillRanks(rules),
    skillText: pick('Skill'),
    senses: { vision: s.vision ?? null, text: pick('Senses') },
    speeds,
    reach: s.reach ?? 5,
    attacks: attacksFromHtml(s.description?.value),
    special,
    supportBenefit: pick('Support Benefit'),
    advancedManeuver: maneuverName
      ? { name: maneuverName, text: maneuverDoc ? cleanText(maneuverDoc.system?.description?.value) : null }
      : null,
    flags: {
      mindless: immunities.includes('mental'),
      noGrowth: /doesn't grow larger/i.test(special ?? ''),
      optionalGrowth: /can choose for it to remain/i.test(special ?? ''),
      negativeHealing: rules.some((r) => r.path === 'system.attributes.hp.negativeHealing' && r.value === true),
    },
    immunities,
    weaknesses: rules
      .filter((r) => r.key === 'Weakness')
      .flatMap((r) => [].concat(r.type).map((type) => ({ type, value: r.value }))),
    resistances: rules
      .filter((r) => r.key === 'Resistance')
      .flatMap((r) => [].concat(r.type).map((type) => ({ type, value: r.value }))),
  }
}

/** The two eidolon key-attribute presets the shared Eidolon feature offers, named after the Swarm text. */
export function sharedEidolonPresets(sharedDoc, swarmFoundryDoc) {
  const choice = (sharedDoc?.system?.rules ?? []).find((r) => r.key === 'ChoiceSet' && r.flag === 'eidolonKAS')
  if (!choice) return []
  const swarm = swarmFoundryDoc ? parseEidolonText(swarmFoundryDoc.system.description.value).presets : []
  return choice.choices.map((c) => {
    const v = c.value
    const twin = swarm.find((p) => p.str === v.str && p.dex === v.dex && p.acItem === v.item && p.dexCap === v.dexCap)
    const fallback = v.type === 'strength' ? 'Strength' : 'Dexterity'
    return {
      name: twin ? twin.name.replace(/\s+Swarm$/, '') : fallback,
      key: v.type === 'strength' ? 'str' : 'dex',
      str: v.str,
      dex: v.dex,
      acItem: v.item,
      dexCap: v.dexCap,
    }
  })
}

function parseAttributeLine(text) {
  const out = {}
  for (const m of String(text).matchAll(/(Str|Dex|Con|Int|Wis|Cha)\s+([+–-]?\d+)/g)) out[m[1].toLowerCase()] = num(m[2])
  return out
}

/** Eidolon stat block text (module or Foundry) to labelled fields and type-specific presets. */
export function parseEidolonText(html) {
  const pairs = labelledPairs(html)
  const pick = (label) => pairs.find((p) => p.label === label)?.value ?? null
  const presets = []
  for (const para of String(html ?? '').match(/<p>[\s\S]*?<\/p>/g) ?? []) {
    const text = cleanText(para).replace(/\s+/g, ' ')
    const m = /^(.+?)\s+Str\s*([+–-]\d+),?\s*Dex\s*([+–-]\d+),?\s*Con\s*([+–-]\d+),?\s*Int\s*([+–-]\d+),?\s*Wis\s*([+–-]\d+),?\s*Cha\s*([+–-]\d+);\s*\+(\d+) AC \(\+(\d+) Dex cap\)/.exec(text)
    if (!m) continue
    presets.push({
      name: m[1].trim(),
      str: num(m[2]),
      dex: num(m[3]),
      con: num(m[4]),
      int: num(m[5]),
      wis: num(m[6]),
      cha: num(m[7]),
      acItem: Number(m[8]),
      dexCap: Number(m[9]),
    })
  }
  const attr = pick('Eidolon Attributes')
  return {
    tradition: pick('Tradition'),
    traits: pick('Traits'),
    homePlane: pick('Home Plane') ?? pairs.find((p) => p.label.startsWith('Home Plane'))?.value ?? null,
    sizeText: pick('Size'),
    attributes: attr ? parseAttributeLine(attr) : null,
    skills: pick('Skills'),
    senses: pick('Senses'),
    speed: pick('Speed'),
    presets,
  }
}

function sizeWords(text) {
  return SIZE_WORDS.filter((w) => new RegExp(`\\b${w}\\b`).test(text ?? ''))
}

function presetKey(p) {
  return p.str >= p.dex ? 'str' : 'dex'
}

const VISION_WORDS = { darkvision: 'darkvision', 'low-light-vision': 'low-light vision', normal: null }

/** One module eidolon doc plus the matching Foundry class-feature doc to a row. */
export function extractEidolon(moduleDoc, foundryDoc, { presets: shared = [] } = {}) {
  const s = moduleDoc.system
  const rules = s.rules ?? []
  const mod = parseEidolonText(s.description?.value)
  const fnd = foundryDoc ? parseEidolonText(foundryDoc.system.description.value) : null
  const moduleTag = tagOf(s.publication)
  const foundryTag = foundryDoc ? tagOf(foundryDoc.system.publication) : null
  const tag = foundryTag ?? moduleTag
  const text = (field) => fnd?.[field] ?? mod[field]

  const moduleSpeed = s.speed
  const speedLine = text('speed')
  const speeds = speedLine ? parseSpeedLine(speedLine) : { land: moduleSpeed }
  const sizeLine = text('sizeText')
  const sizes = sizeLine ? sizeWords(sizeLine) : [SIZES[s.size]]
  const sensesText = text('senses')

  const overrides = []
  if (fnd?.speed && speeds.land !== undefined && speeds.land !== moduleSpeed) {
    overrides.push({ field: 'speed', module: moduleSpeed, foundry: speeds.land })
  }
  if (fnd?.sizeText && sizes.length && !sizes.includes(SIZES[s.size])) {
    overrides.push({ field: 'size', module: SIZES[s.size], foundry: sizes })
  }
  if (fnd?.senses) {
    const want = VISION_WORDS[s.vision]
    const ok = want === null ? !/darkvision|low-light|no vision/.test(fnd.senses) : fnd.senses.includes(want)
    if (!ok) overrides.push({ field: 'senses', module: s.vision, foundry: fnd.senses })
  }

  const own = (fnd?.presets.length ? fnd.presets : mod.presets).map((p) => ({ ...p, key: presetKey(p) }))
  const ruleAbilities = {}
  for (const a of ['con', 'int', 'wis', 'cha']) ruleAbilities[a] = statValue(rules, a) ?? 0
  const abilities = own.length ? null : ruleAbilities
  const resolved = own.length ? own : shared.map((p) => ({ ...p, ...ruleAbilities }))
  const ordered = resolved.map((p) => ({
    name: p.name,
    key: p.key,
    str: p.str,
    dex: p.dex,
    con: p.con,
    int: p.int,
    wis: p.wis,
    cha: p.cha,
    acItem: p.acItem,
    dexCap: p.dexCap,
  }))

  const row = {
    key: slugify(moduleDoc.name),
    name: moduleDoc.name,
    title: tag.title,
    license: tag.license,
    remaster: Boolean(foundryDoc ? foundryDoc.system.publication?.remaster : s.publication?.remaster),
    tradition: text('tradition'),
    traits: text('traits'),
    homePlane: text('homePlane'),
    sizes,
    sizeText: sizeLine,
    abilities,
    presets: ordered,
    skills: text('skills') ? text('skills').split(',').map((x) => x.trim()) : [],
    senses: { vision: s.vision ?? null, text: sensesText },
    speeds,
    foundryOverrides: overrides,
  }
  if (foundryTag) {
    row.foundryRef = { what: `${foundryDoc.name} class feature`, title: foundryTag.title, license: foundryTag.license }
  }
  if (foundryTag && (moduleTag.title !== tag.title || moduleTag.license !== tag.license)) {
    row.moduleTag = { title: moduleTag.title, license: moduleTag.license }
  }
  return row
}

function strikeOf(doc) {
  const r = (doc.system.rules ?? []).find((x) => x.key === 'Strike')
  const base = r?.damage?.base
  const choice = (doc.system.rules ?? []).find((x) => x.key === 'ChoiceSet')
  if (base && /^\{item\|/.test(base.damageType) && choice) {
    return {
      name: doc.name,
      actions: 1,
      traits: (r.traits ?? []).filter((t) => t !== 'unarmed'),
      range: 'melee',
      damage: `${base.dice}${base.die} ${choice.choices.map((c) => c.value).join(' or ')}`,
    }
  }
  return {
    name: r?.label ?? doc.name,
    actions: 1,
    traits: (r?.traits ?? []).filter((t) => t !== 'unarmed'),
    range: 'melee',
    damage: base ? `${base.dice}${base.die} ${base.damageType}` : null,
  }
}

/** Prototype Construct ancestry + Construct Companion feature + its two strikes. */
export function extractConstruct({ ancestry, feature, strikes }) {
  const a = ancestry.system
  const f = feature.system
  const abilities = {}
  for (const k of ABILITIES) abilities[k] = statValue(f.rules ?? [], k) ?? 0
  return {
    key: slugify(ancestry.name),
    name: ancestry.name,
    ...tagOf(a.publication),
    remaster: Boolean(a.publication?.remaster),
    featureTag: tagOf(f.publication),
    hp: a.hp,
    sizes: sizeOptions(a),
    speeds: { land: a.speed },
    senses: { vision: a.vision ?? null, text: null },
    abilities,
    attacks: strikes.map(strikeOf),
    immunities: immunityList(f.rules ?? []),
  }
}

const scoreMod = (n) => Math.floor((n - 10) / 2)

const stripTag = (s) => String(s).replace(/\{@\w+ ([^|}]*)[^}]*\}/g, '$1')

/** Pf2eTools `eidolon[]` to legacy rows. `books` maps Pf2eTools source code to { name, license }. */
export function extractLegacyEidolons(cf, books) {
  return (cf.eidolon ?? []).map((e) => {
    const book = books[e.source]
    const corrections = []
    const presets = e.stats.map((st) => {
      let scores = st.abilityScores
      if (e.name === PSYCHOPOMP_CORRECTION.eidolon && st.name === PSYCHOPOMP_CORRECTION.preset) {
        corrections.push({
          preset: st.name,
          reason: PSYCHOPOMP_CORRECTION.reason,
          from: { ...scores },
          to: { ...PSYCHOPOMP_CORRECTION.to },
        })
        scores = { ...PSYCHOPOMP_CORRECTION.to }
      }
      const p = { name: st.name }
      for (const a of ABILITIES) p[a] = scoreMod(scores[a])
      p.acItem = st.ac.number
      p.dexCap = st.ac.dexCap
      return p
    })
    const row = {
      key: slugify(e.name),
      name: e.name,
      title: `Pathfinder ${book.name}`,
      license: book.license,
      source: e.source,
      legacy: true,
      tradition: e.tradition ?? null,
      traits: (e.traits ?? []).join(', '),
      sizes: (e.size ?? []).map((x) => x[0].toUpperCase() + x.slice(1)),
      presets: presets.map((p) => ({ ...p, key: presetKey(p) })),
      skills: e.skills ?? [],
      senses: { vision: null, text: (e.senses?.other ?? []).map(stripTag).join(', ') || null },
      speeds: Object.fromEntries(Object.entries(e.speed ?? {}).map(([k, v]) => [k === 'walk' ? 'land' : k, v])),
    }
    if (corrections.length) row.corrections = corrections
    return row
  })
}

const BOOK_STRIP = /^pathfinder\s+|[^a-z0-9]+/g
export const bookKey = (title) => String(title).toLowerCase().replace(BOOK_STRIP, '')

/** Everything Pf2eTools says about one animal, normalised for the drift test. */
export function normalizePf2eToolsAnimal(c) {
  const damageOf = (a) => stripTag(a.damage ?? '').replace(/\s+/g, ' ').trim()
  const senses = [...(c.senses?.other ?? []), ...(c.senses?.imprecise ?? []), ...(c.senses?.precise ?? [])].map(stripTag)
  return {
    source: c.source,
    hp: c.hp,
    abilities: Object.fromEntries(ABILITIES.map((a) => [a, c.abilityMods?.[a] ?? 0])),
    sizes: (c.size ?? []).map((x) => x[0].toUpperCase() + x.slice(1)),
    speeds: Object.fromEntries(Object.entries(c.speed ?? {}).map(([k, v]) => [k === 'walk' ? 'land' : k, v])),
    skill: c.skill ? stripTag(c.skill) : null,
    senses,
    attacks: (c.attacks ?? []).map((a) => ({
      name: a.name,
      range: String(a.range ?? '').toLowerCase(),
      traits: a.traits ?? [],
      damage: damageOf(a),
    })),
  }
}

/** Pf2eTools companions grouped by lower-cased name (a name can appear in several books). */
function pf2eToolsByName(cf) {
  const map = new Map()
  for (const c of cf.companion ?? []) {
    const k = c.name.toLowerCase()
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(c)
  }
  return map
}

/** The Pf2eTools row for the same animal in the same edition, preferring the same book. */
function pf2eToolsTwin(rows, row, books) {
  const sameBook = rows.find((c) => books[c.source] && bookKey(`Pathfinder ${books[c.source].name}`) === bookKey(row.title))
  if (sameBook) return { twin: sameBook, sameBook: true }
  const sameEdition = rows.find((c) => Boolean(c.remaster) === Boolean(row.remaster))
  return { twin: sameEdition ?? null, sameBook: false }
}

/** Why a row cannot ship in the tables, or null. SPEC: ORC/OGL text only. */
export function exclusionReason(row) {
  if (!row.title) return 'no source book on the module row, so no licence tag can be reviewed'
  if (/community use|\bCUP\b/i.test(row.title)) {
    return `source "${row.title}" is Paizo's Community Use Policy, not ORC or OGL`
  }
  if (row.license !== 'ORC' && row.license !== 'OGL') return `licence "${row.license}" is neither ORC nor OGL`
  return null
}

/**
 * Licence-tag review: one row per table row, with a verdict.
 *   confirmed      two independent sources agree on the tag (module and Foundry, the book in Pf2eTools
 *                  sources.json, or the same-book Pf2eTools row)
 *   single-source  one source only (module tag, or Pf2eTools for legacy rows); consistent across the book
 *   corrected      module and Foundry disagreed; Foundry's publication is used
 *   mismatch       unresolved; the structure test fails on any
 */
export function buildReview(rowsByKind, { books = {}, pf2eTools = null } = {}) {
  const knownBooks = new Map(Object.values(books).map((b) => [bookKey(b.name), b.license]))
  const perTitle = new Map()
  for (const rows of Object.values(rowsByKind)) {
    for (const r of rows) {
      if (!perTitle.has(r.title)) perTitle.set(r.title, new Set())
      perTitle.get(r.title).add(r.license)
    }
  }
  const byName = pf2eTools ? pf2eToolsByName(pf2eTools) : new Map()
  const out = []
  for (const [kind, rows] of Object.entries(rowsByKind)) {
    for (const r of rows) {
      const checks = []
      const bookLicense = kind === 'legacyEidolon' ? null : (knownBooks.get(bookKey(r.title)) ?? null)
      if (bookLicense) {
        checks.push({ source: 'Pf2eTools sources.json (book licence)', license: bookLicense, agrees: bookLicense === r.license })
      }
      if (kind === 'animalCompanion' && byName.has(r.name.toLowerCase())) {
        const { twin, sameBook } = pf2eToolsTwin(byName.get(r.name.toLowerCase()), r, books)
        if (twin && sameBook) {
          const l = books[twin.source].license
          checks.push({ source: `Pf2eTools row (${twin.source})`, license: l, agrees: l === r.license })
        }
      }
      if (r.foundryRef) {
        checks.push({
          source: `Foundry ${r.foundryRef.what}`,
          license: r.foundryRef.license,
          title: r.foundryRef.title,
          agrees: r.foundryRef.license === r.license && r.foundryRef.title === r.title,
        })
      }
      if (r.moduleTag) {
        checks.push({ source: 'module tag', license: r.moduleTag.license, title: r.moduleTag.title, agrees: false })
      }
      const agreeing = checks.filter((c) => c.agrees).length
      let verdict
      let note
      if (r.moduleTag) {
        verdict = 'corrected'
        note = `module tag "${r.moduleTag.title}" / ${r.moduleTag.license} replaced by Foundry's publication`
      } else if (perTitle.get(r.title).size > 1) {
        verdict = 'mismatch'
        note = 'the same book carries both ORC and OGL in these tables'
      } else if (agreeing === 0 && checks.length > 0) {
        verdict = 'mismatch'
        note = 'an independent source disagrees; resolve by hand'
      } else if (agreeing > 0) {
        verdict = 'confirmed'
        note = checks.filter((c) => c.agrees).map((c) => c.source).join('; ')
        const clash = checks.filter((c) => !c.agrees).map((c) => `${c.source} says ${c.license}`)
        if (clash.length) note += ` (advisory: ${clash.join('; ')}, an earlier edition of the book)`
      } else {
        verdict = 'single-source'
        note =
          kind === 'legacyEidolon'
            ? 'tag from Pf2eTools sources.json only'
            : 'module tag only; book not in Pf2eTools sources.json, no Foundry row'
      }
      out.push({ kind, name: r.name, title: r.title, license: r.license, remaster: r.remaster ?? null, checks, verdict, note })
    }
  }
  return out
}

/** Distinct OGL titles across the table rows, sorted (the licence notice's Section 15 list). */
export function oglTitles(rows) {
  return dedupeTitles(rows.filter((r) => r.license === 'OGL').map((r) => r.title))
}

/**
 * Distinct titles, sorted, with spelling variants of one book collapsed ("Pathfinder Secrets of Magic" and
 * "Pathfinder: Secrets of Magic" match once the leading Pathfinder and punctuation go). The most frequent spelling wins; ties go to the sorted-first.
 */
export function dedupeTitles(titles) {
  const counts = new Map()
  for (const t of titles) counts.set(t, (counts.get(t) ?? 0) + 1)
  const byBook = new Map()
  for (const t of [...counts.keys()].sort()) {
    const k = t.toLowerCase().replace(/^pathfinder\b/, '').replace(/[^a-z0-9]+/g, '')
    const best = byBook.get(k)
    if (best === undefined || counts.get(t) > counts.get(best)) byBook.set(k, t)
  }
  return [...byBook.values()].sort()
}

export const SECTION15_START = '<!-- pets-section-15:start -->'
export const SECTION15_END = '<!-- pets-section-15:end -->'

export function refreshSection15(doc, titles) {
  const a = doc.indexOf(SECTION15_START)
  const b = doc.indexOf(SECTION15_END)
  if (a < 0 || b < a) throw new Error('LICENCE.md has no pets-section-15 markers')
  const list = dedupeTitles(titles).map((t) => `- ${t}`).join('\n')
  return `${doc.slice(0, a + SECTION15_START.length)}\n${list}\n${doc.slice(b)}`
}

/** Build every committed table from already-loaded sources. Pure and deterministic. */
export function buildTables(sources) {
  const { pins, module: mod, foundryEidolons = new Map(), foundryConstructRef = null, pf2eTools } = sources
  const maneuvers = new Map(mod.maneuvers.map((d) => [d._id, d]))
  const byName = (a, b) => a.name.localeCompare(b.name)

  const excluded = []
  const animals = []
  for (const d of mod.ancestries.filter((x) => x.type === 'ancestry')) {
    const row = extractAnimalCompanion(d, { maneuvers })
    const why = exclusionReason(row)
    if (why) excluded.push({ name: row.name, reason: why, moduleTag: { title: row.title, license: row.license } })
    else animals.push(row)
  }
  animals.sort(byName)
  excluded.sort(byName)

  const shared = sharedEidolonPresets(mod.sharedEidolon, foundryEidolons.get('Swarm Eidolon'))
  const eidolons = mod.eidolons
    .map((d) => extractEidolon(d, foundryEidolons.get(d.name) ?? null, { presets: shared }))
    .sort(byName)

  const books = {}
  for (const s of pf2eTools?.sources?.source ?? []) books[s.source] = { name: s.name, license: s.license }
  const legacy = pf2eTools?.companionsfamiliars ? extractLegacyEidolons(pf2eTools.companionsfamiliars, books) : []
  const construct = mod.construct ? extractConstruct(mod.construct) : null
  if (construct && foundryConstructRef) {
    construct.foundryRef = {
      what: foundryConstructRef.what,
      title: foundryConstructRef.doc.system.publication?.title ?? null,
      license: foundryConstructRef.doc.system.publication?.license ?? null,
    }
  }

  const names = new Set(animals.map((a) => a.name.toLowerCase()))
  const gapRows = EXPECTED_GAP_NAMES.filter((n) => !names.has(n.toLowerCase())).map((name) => ({ name, reason: GAP_REASON }))
  const aliases = ALIASES.filter((a) => names.has(a.target.toLowerCase()))

  const rowsByKind = { animalCompanion: animals, eidolon: eidolons, legacyEidolon: legacy }
  if (construct) rowsByKind.construct = [construct]
  const review = buildReview(rowsByKind, { books, pf2eTools: pf2eTools?.companionsfamiliars ?? null })

  const crosscheck = { animals: {}, foundryEidolons: {} }
  if (pf2eTools?.companionsfamiliars) {
    const by = pf2eToolsByName(pf2eTools.companionsfamiliars)
    for (const a of animals) {
      const rows = by.get(a.name.toLowerCase())
      if (!rows) continue
      const { twin, sameBook } = pf2eToolsTwin(rows, a, books)
      if (twin) crosscheck.animals[a.name] = { ...normalizePf2eToolsAnimal(twin), sameBook }
    }
  }
  for (const [name, doc] of [...foundryEidolons.entries()].sort(([x], [y]) => x.localeCompare(y))) {
    const t = parseEidolonText(doc.system.description.value)
    crosscheck.foundryEidolons[name] = {
      tradition: t.tradition,
      traits: t.traits,
      sizeText: t.sizeText,
      attributes: t.attributes,
      presets: t.presets,
      skills: t.skills,
      senses: t.senses,
      speed: t.speed,
      title: doc.system.publication?.title ?? null,
      license: doc.system.publication?.license ?? null,
    }
  }

  const meta = { generator: 'scripts/critcrafter-pets-extract.mjs', pins }
  const allRows = [...animals, ...eidolons, ...legacy, ...(construct ? [construct] : [])]
  for (const r of allRows) delete r.foundryRef
  return {
    animalCompanions: { meta, rows: animals },
    eidolons: { meta, rows: eidolons },
    legacyEidolons: { meta, rows: legacy },
    construct: { meta, rows: construct ? [construct] : [] },
    review: { meta, rows: review },
    gaps: { meta, rows: gapRows, aliases, excluded },
    crosscheck: { meta, ...crosscheck },
    oglTitles: oglTitles(allRows),
  }
}
