// An entry's description as plain text, for pickers and their search. Kept per entry: the bundle never changes.
const texts = new WeakMap()
const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&rsquo;': '’' }
// Foundry's Pathfinder2eActions font: 1/a/A one action, 2/d/D two, 3/t/T three, f/F free, r/R reaction.
const GLYPH = { 1: '1 action', a: '1 action', A: '1 action', 2: '2 actions', d: '2 actions', D: '2 actions', 3: '3 actions', t: '3 actions', T: '3 actions', f: 'Free action', F: 'Free action', r: 'Reaction', R: 'Reaction' }
const ACTION_GLYPH = /<[^>]*class=["'][^"']*\baction-glyph\b[^"']*["'][^>]*>([^<]*)<\/[^>]+>/g

export function plainText(entry) {
  if (!texts.has(entry)) {
    texts.set(entry, (entry.description || '')
      .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, '$1').replace(/\[\[[^\]]*\]\]\{([^}]*)\}/g, '$1')
      .replace(/@(\w+)\[([^\]|]*)[^\]]*\]/g, (_, kind, what) => (kind === 'UUID' ? what.split(/[.:]/).pop().replace(/-/g, ' ') : what))
      .replace(ACTION_GLYPH, (_, glyph) => GLYPH[glyph.trim()] ?? glyph.trim())
      .replace(/<\/(p|li|h\d|tr)>|<br\s*\/?>|<hr\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#?\w+;/g, (e) => ENTITIES[e] ?? e)
      .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim())
  }
  return texts.get(entry)
}
