// An entry's description as plain text, for pickers and their search. Kept per entry: the bundle never changes.
const texts = new WeakMap()
const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&rsquo;': '’' }

export function plainText(entry) {
  if (!texts.has(entry)) {
    texts.set(entry, (entry.description || '')
      .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, '$1').replace(/\[\[[^\]]*\]\]\{([^}]*)\}/g, '$1')
      .replace(/@(\w+)\[([^\]|]*)[^\]]*\]/g, (_, kind, what) => (kind === 'UUID' ? what.split(/[.:]/).pop().replace(/-/g, ' ') : what))
      .replace(/<\/(p|li|h\d|tr)>|<br\s*\/?>|<hr\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#?\w+;/g, (e) => ENTITIES[e] ?? e)
      .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim())
  }
  return texts.get(entry)
}
